import path from "node:path"
import { storyNameFromExport, toId } from "storybook/internal/csf"
import { createTools } from "storybook/internal/tools"

// The only place this site talks to Storybook: everything a page shows (the
// component list, the MDX, the story snippets, the props) comes from the
// Storybook Node SDK running against the Storybook project in STORYBOOK_DIR.

export const STORYBOOK_DIR = path.resolve(
  process.env.STORYBOOK_DIR ?? "../../packages/ui"
)

// Where the built Storybook (`storybook build`) is served, same origin as the
// site. See scripts/sync-storybook.mjs.
export const STORYBOOK_URL = "/storybook"

export type Story = {
  id: string
  name: string
  snippet?: string
}

export type Component = {
  id: string
  name: string
  /** The stories file, relative to STORYBOOK_DIR. */
  path: string
  reactComponentMeta?: { filePath: string }
  stories: Story[]
  docs?: Record<string, Doc>
}

type Doc = { id: string; path: string; content: string }

export type DocsPage = {
  slug: string
  title: string
  description: string
  /** The MDX source, without the lifted title and description. */
  body: string
  /** The MDX file, relative to STORYBOOK_DIR. */
  path: string
  /** The component the MDX is attached to with `<Meta of>`, if any. */
  component?: Component
  /** The SDK's own markdown rendering of the page, used for "Copy Page". */
  markdown: string
}

type ToolResult<T> = { ok: boolean; data: T; markdown: string }

async function load() {
  const tools = await createTools({ cwd: STORYBOOK_DIR, mode: "local" })

  try {
    const list = (await tools.call("docs.list", {
      withStoryIds: true,
    })) as ToolResult<{
      manifests: {
        componentManifest: { components: Record<string, unknown> }
        docsManifest?: { docs: Record<string, unknown> }
      }
    }>
    const { componentManifest, docsManifest } = list.data.manifests
    const ids = [
      ...Object.keys(componentManifest.components),
      // MDX that is not attached to a component.
      ...Object.keys(docsManifest?.docs ?? {}),
    ]

    // docs.list has no paths and no docs content, so every entry is fetched
    // individually.
    const shown = (await Promise.all(
      ids.map((id) => tools.call("docs.show", { id }))
    )) as ToolResult<{
      entry:
        | { kind: "component"; component: Component }
        | { kind: "doc"; doc: Doc }
    }>[]

    const components = shown.flatMap(({ data: { entry } }) =>
      entry.kind === "component" ? [entry.component] : []
    )

    const pages: DocsPage[] = shown
      .flatMap(({ data: { entry }, markdown }) => {
        const [component, docs] =
          entry.kind === "component"
            ? [entry.component, Object.values(entry.component.docs ?? {})]
            : [undefined, [entry.doc]]

        return docs.map((doc) => ({
          slug: path.basename(doc.path, ".mdx"),
          ...liftHeader(doc.content),
          path: doc.path,
          component,
          markdown,
        }))
      })
      .sort((a, b) => a.title.localeCompare(b.title))

    return { components, pages }
  } finally {
    await tools.close()
  }
}

// Loaded once per process: there is nothing to subscribe to, so the dev server
// has to be restarted to see a change in the Storybook.
let loaded: ReturnType<typeof load> | undefined
export const getStorybook = () => (loaded ??= load())

// Convention: the MDX starts with `# Title` and one paragraph. The site shows
// those in its page header, where shadcn's frontmatter title and description
// normally go.
function liftHeader(content: string) {
  const match =
    /^# (.+)\n+(?:((?![#<`|\-*>]|import |export ).+)(?:\n|$))?/m.exec(content)

  if (!match) {
    throw new Error("Storybook MDX must start with a `# Title` heading.")
  }

  return {
    title: match[1].trim(),
    description: (match[2] ?? "").trim(),
    body:
      content.slice(0, match.index) +
      content.slice(match.index + match[0].length),
  }
}

// Resolves what `<Canvas of={ButtonStories.Demo} />` points at. The SDK returns
// the raw MDX source, so `of` is an import reference: a module specifier
// relative to the MDX file plus an export name.
export async function resolveStory(
  docPath: string,
  specifier: string,
  exportName: string
) {
  const { components } = await getStorybook()
  const withoutExtension = (file: string) =>
    path.posix.normalize(file).replace(/\.[jt]sx?$/, "")
  const storiesFile = withoutExtension(
    path.posix.join(path.posix.dirname(docPath), specifier)
  )
  const component = components.find(
    (component) => withoutExtension(component.path) === storiesFile
  )
  const storyId =
    component && toId(component.id, storyNameFromExport(exportName))

  if (!component?.stories.some((story) => story.id === storyId)) {
    throw new Error(
      `${docPath}: no story "${exportName}" found in "${specifier}".`
    )
  }

  return storyId!
}

export async function getStory(storyId: string) {
  const { components } = await getStorybook()

  for (const component of components) {
    const story = component.stories.find((story) => story.id === storyId)

    if (story) {
      return { story, component }
    }
  }

  throw new Error(`Story "${storyId}" not found.`)
}
