import { compile, createProcessor, run } from "@mdx-js/mdx"
import { mdxPreset } from "fumadocs-core/content/mdx/preset-runtime"
import type { StructuredData } from "fumadocs-core/mdx-plugins"
import type { TOCItemType } from "fumadocs-core/toc"
import type { Root } from "mdast"
import type { MdxJsxFlowElement } from "mdast-util-mdx"
import type { MDXContent } from "mdx/types"
import * as runtime from "react/jsx-runtime"
import rehypePrettyCode from "rehype-pretty-code"
import { visit } from "unist-util-visit"

import { transformers } from "@/lib/highlight-code"
import type { PageData } from "@/lib/source"
import { PRIORITY, type Inputs } from "@/lib/story-frames"
import { resolveStory } from "@/lib/storybook"

// Storybook MDX can import any module of its project. This site compiles the
// MDX without that project's bundler, so it has to provide those modules.
const MODULES: Record<string, () => Promise<Record<string, unknown>>> = {
  "@tabler/icons-react": () => import("@tabler/icons-react"),
  "lucide-react": () => import("lucide-react"),
}

type Import = { specifier: string; imported: string; local: string }

// Compiles a page's MDX with the same pipeline as shadcn's docs (fumadocs'
// MDX preset, with rehype-pretty-code instead of its code highlighter), so
// the output HTML matches theirs.
export async function compileMdx(page: PageData) {
  const imported: Import[] = []
  const options = await mdxPreset({
    remarkPlugins: (plugins) => [
      [remarkStorybook, { docPath: page.storybook?.path, imports: imported }],
      ...plugins,
    ],
    rehypeCodeOptions: false,
    rehypePlugins: [
      [
        rehypePrettyCode,
        {
          theme: { dark: "vesper", light: "github-light-default" },
          transformers,
        },
      ],
    ],
  })
  const compiled = await compile(page.body, options)
  const mdx = (await run(compiled, {
    ...runtime,
    baseUrl: import.meta.url,
  })) as {
    default: MDXContent
    toc: TOCItemType[]
    structuredData: StructuredData
  }

  // What the MDX imported, to pass to it as MDX components.
  const imports: Record<string, unknown> = {}
  for (const { specifier, imported: name, local } of imported) {
    const module = await MODULES[specifier]?.()
    if (!module) {
      throw new Error(
        `${page.storybook?.path} imports "${specifier}", which this site does not provide. Add it to MODULES in lib/mdx.ts.`
      )
    }
    imports[local] = module[name]
  }

  return { ...mdx, imports }
}

// Maps Storybook's MDX onto MDX this site can render without Storybook:
// - imports are dropped, so every component resolves to an MDX component of
//   the site (see mdx-components.tsx). Imports of other modules than stories
//   and doc blocks are recorded in `imports`;
// - <Meta> renders nothing;
// - <Canvas of={ButtonStories.Demo} /> becomes <Canvas storyId="..." />, and
//   the first ones of a page get `priority`: they are what a reader sees
//   first.
function remarkStorybook({
  docPath,
  imports,
}: {
  docPath?: string
  imports: Import[]
}) {
  return async (tree: Root) => {
    const storiesModules = storiesModulesOf(tree)

    tree.children = tree.children.filter((node) => {
      if (node.type === "mdxjsEsm") {
        for (const statement of node.data?.estree?.body ?? []) {
          if (statement.type !== "ImportDeclaration") continue
          const source = String(statement.source.value)
          for (const specifier of statement.specifiers) {
            if (
              specifier.type !== "ImportNamespaceSpecifier" &&
              source !== "@storybook/addon-docs/blocks"
            ) {
              imports.push({
                specifier: source,
                local: specifier.local.name,
                imported:
                  specifier.type === "ImportSpecifier" &&
                  specifier.imported.type === "Identifier"
                    ? specifier.imported.name
                    : "default",
              })
            }
          }
        }
        return false
      }

      return !(node.type === "mdxJsxFlowElement" && node.name === "Meta")
    })

    await Promise.all(
      canvasesOf(tree).map(async (node, index) => {
        const storyId = await storyOf(node, storiesModules, docPath)
        node.attributes = [
          ...node.attributes.filter(
            (attribute) =>
              attribute.type !== "mdxJsxAttribute" || attribute.name !== "of"
          ),
          { type: "mdxJsxAttribute", name: "storyId", value: storyId },
          ...(index < PRIORITY
            ? [{ type: "mdxJsxAttribute" as const, name: "priority" }]
            : []),
        ]
      })
    )
  }
}

/** `import * as ButtonStories from "./button.stories"`, by namespace. */
function storiesModulesOf(tree: Root) {
  const modules = new Map<string, string>()
  for (const node of tree.children) {
    if (node.type !== "mdxjsEsm") continue
    for (const statement of node.data?.estree?.body ?? []) {
      if (statement.type !== "ImportDeclaration") continue
      for (const specifier of statement.specifiers) {
        if (specifier.type === "ImportNamespaceSpecifier") {
          modules.set(specifier.local.name, String(statement.source.value))
        }
      }
    }
  }
  return modules
}

function canvasesOf(tree: Root) {
  const canvases: MdxJsxFlowElement[] = []
  visit(tree, "mdxJsxFlowElement", (node) => {
    if (node.name === "Canvas") canvases.push(node)
  })
  return canvases
}

const attributeOf = (node: MdxJsxFlowElement, name: string) =>
  node.attributes.find(
    (attribute) =>
      attribute.type === "mdxJsxAttribute" && attribute.name === name
  )?.value

/** The story id that `<Canvas of={ButtonStories.Demo} />` points at. */
function storyOf(
  node: MdxJsxFlowElement,
  storiesModules: Map<string, string>,
  docPath?: string
) {
  const of = attributeOf(node, "of")
  const expression = typeof of === "object" ? of?.value : ""
  const [, module, exportName] =
    /^\s*(\w+)\.(\w+)\s*$/.exec(expression ?? "") ?? []
  const specifier = storiesModules.get(module)

  if (!docPath || !specifier) {
    throw new Error(
      `<Canvas of={${expression}} /> must reference an export of a stories module imported with \`import * as\`.`
    )
  }
  return resolveStory(docPath, specifier, exportName)
}

/**
 * The first previews of a page, as the inputs of their iframes. The site
 * prepares these before the page is opened. See lib/story-frames.ts.
 */
export async function firstPreviews(page: PageData): Promise<Inputs[]> {
  const tree = createProcessor({ format: "mdx" }).parse(page.body) as Root
  const storiesModules = storiesModulesOf(tree)

  return Promise.all(
    canvasesOf(tree)
      .slice(0, PRIORITY)
      .map(async (node) => {
        const text = (name: string) => {
          const value = attributeOf(node, name)
          return typeof value === "string" ? value : undefined
        }
        return {
          story: await storyOf(node, storiesModules, page.storybook?.path),
          className: text("className"),
          previewClassName: text("previewClassName"),
          align: text("align") as Inputs["align"],
          direction: text("direction") as Inputs["direction"],
          chromeless:
            attributeOf(node, "chromeLessOnMobile") === undefined ? undefined : "",
        }
      })
  )
}
