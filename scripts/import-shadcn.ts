/**
 * Turns shadcn/ui's docs content into Storybook content.
 *
 * shadcn authors a component page as MDX that embeds demos by name:
 *
 *   <ComponentPreview name="button-with-icon" />      (content/docs/components/base/button.mdx)
 *   export default function ButtonWithIcon() { ... }   (examples/base/button-with-icon.tsx)
 *
 * In Storybook the same page is MDX that embeds stories:
 *
 *   <Canvas of={ButtonStories.ButtonWithIcon} />       (src/components/ui/button.mdx)
 *   export const ButtonWithIcon = meta.story({ ... })  (src/components/ui/button.stories.tsx)
 *
 * So every demo file becomes one story, and every `ComponentPreview` becomes a `Canvas`. All other
 * MDX is kept as it is.
 *
 * Usage: tsx scripts/import-shadcn.ts <path to shadcn-ui/apps/v4> [page ...]
 */
import fs from "node:fs"
import path from "node:path"

import prettier from "prettier"
import { Node, Project, type SourceFile, type Statement } from "ts-morph"

const [appDirArg, ...onlyPages] = process.argv.slice(2)
if (!appDirArg) {
  throw new Error(
    "Usage: tsx scripts/import-shadcn.ts <shadcn-ui/apps/v4> [page ...]"
  )
}

const BASE = "base"
const appDir = path.resolve(appDirArg)
const pagesDir = path.join(appDir, "content/docs/components", BASE)
const demosDir = path.join(appDir, "examples", BASE)
const uiDir = path.resolve(import.meta.dirname, "../packages/ui")
const outDir = path.join(uiDir, "src/components/ui")

const PREVIEW_PATTERN = /<ComponentPreview\b([\s\S]*?)\/>/g

type Preview = { demo: string; attributes: string }
type Page = {
  slug: string
  title: string
  description: string
  body: string
  previews: Preview[]
}
type ImportedName = { imported: string; isType: boolean }
type ModuleImports = {
  defaultName?: string
  namespaceName?: string
  named: Map<string, ImportedName>
}
type Story = {
  demo: string
  exportName: string
  name: string
  render: string
  hoisted: string[]
}
type Skipped = { demo: string; reason: string }

const pascalCase = (value: string) =>
  value
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("")

const titleCase = (value: string) =>
  value
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ")

function readPage(slug: string): Page {
  const source = fs.readFileSync(path.join(pagesDir, `${slug}.mdx`), "utf8")
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n/)
  if (!frontmatter) {
    throw new Error(`${slug}.mdx has no frontmatter`)
  }
  const field = (key: string) => {
    const match = frontmatter[1].match(new RegExp(`^${key}:\\s*(.+)$`, "m"))
    if (!match) {
      throw new Error(`${slug}.mdx has no single-line "${key}" in its frontmatter`)
    }
    return match[1].trim().replace(/^(["'])(.*)\1$/, "$2")
  }
  const body = source.slice(frontmatter[0].length)
  const previews = [...body.matchAll(PREVIEW_PATTERN)].map((match) => {
    const name = match[1].match(/\bname="([^"]+)"/)
    if (!name) {
      throw new Error(`${slug}.mdx has a ComponentPreview without a name`)
    }
    return { demo: name[1], attributes: match[1] }
  })
  return {
    slug,
    title: field("title"),
    description: field("description"),
    body,
    previews,
  }
}

const pages = new Map(
  fs
    .readdirSync(pagesDir)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.slice(0, -".mdx".length))
    .map((slug) => [slug, readPage(slug)])
)

/** A demo belongs to the page whose name it starts with: `button-group-demo` to `button-group`. */
function ownerOf(demo: string): string {
  const candidates = [...pages.keys()].filter(
    (slug) => demo === slug || demo.startsWith(`${slug}-`)
  )
  if (candidates.length === 0) {
    throw new Error(`No page owns the demo "${demo}"`)
  }
  return candidates.reduce((longest, slug) =>
    slug.length > longest.length ? slug : longest
  )
}

/** Every demo some page embeds, grouped by the page that owns it, in the order pages show them. */
const demosByOwner = new Map<string, string[]>()
const pagesOwnerFirst = (owner: string) => [
  pages.get(owner)!,
  ...[...pages.values()].filter((page) => page.slug !== owner),
]
for (const owner of pages.keys()) {
  const demos = new Set<string>()
  for (const page of pagesOwnerFirst(owner)) {
    for (const { demo } of page.previews) {
      if (ownerOf(demo) === owner) {
        demos.add(demo)
      }
    }
  }
  demosByOwner.set(owner, [...demos])
}

const hasUiModule = (slug: string) =>
  fs.existsSync(path.join(outDir, `${slug}.tsx`))

/**
 * Files of the docs site that demos import and that are not shadcn components, so the CLI did not
 * install them. They are copied next to the components, with their imports rewritten like a demo's.
 */
const SUPPORT_FILES: Record<string, string> = {
  "@/components/language-selector": "components/language-selector.tsx",
  "@/components/markdown": "components/markdown.tsx",
  "@/components/message-animated": "components/message-animated.tsx",
  "@/hooks/use-media-query": "hooks/use-media-query.tsx",
  "@/hooks/use-copy-to-clipboard": "hooks/use-copy-to-clipboard.ts",
  "@/lib/ai": "lib/ai.ts",
  "@/lib/message-animations": "lib/message-animations.ts",
}

/** Packages the project does not install: `vite.config.ts` aliases them to small stand-ins. */
const SHIMMED_PACKAGES = ["next/link", "next/image", "next/font/google"]

/** Rewrites a demo's import to what it is in a project made with the shadcn CLI, or says why not. */
function resolveImport(
  specifier: string
): { specifier: string } | { unsupported: string } {
  // The CLI's `rtl` option makes one build of the components serve both directions.
  const ui = specifier.match(
    /^@\/(?:styles\/[^/]+\/ui(?:-rtl)?|registry\/new-york-v4\/ui)\/(.+)$/
  )
  if (ui) {
    return hasUiModule(ui[1])
      ? { specifier: `@/components/ui/${ui[1]}` }
      : { unsupported: `needs the component "${ui[1]}"` }
  }
  const hook = specifier.match(/^@\/registry\/bases\/[^/]+\/hooks\/(.+)$/)
  if (hook) {
    specifier = `@/hooks/${hook[1]}`
  }
  // The docs site's own index of the icons of lucide-react.
  if (specifier === "@/registry/icons/__lucide__") {
    return { specifier: "lucide-react" }
  }
  if (specifier.startsWith("@/")) {
    const target = path.join(uiDir, "src", specifier.slice(2))
    const exists =
      specifier in SUPPORT_FILES ||
      ["", ".ts", ".tsx"].some((extension) => fs.existsSync(target + extension))
    return exists
      ? { specifier }
      : { unsupported: `imports the docs site's own "${specifier}"` }
  }
  if (specifier.startsWith(".")) {
    return { unsupported: `imports the sibling file "${specifier}"` }
  }
  if (SHIMMED_PACKAGES.includes(specifier)) {
    return { specifier }
  }
  const packageName = specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/")
  return fs.existsSync(path.join(uiDir, "node_modules", packageName))
    ? { specifier }
    : { unsupported: `needs the package "${packageName}"` }
}

function copySupportFiles() {
  const project = new Project({ useInMemoryFileSystem: true })
  for (const file of Object.values(SUPPORT_FILES)) {
    const source = project.createSourceFile(
      file,
      fs.readFileSync(path.join(appDir, file), "utf8")
    )
    for (const declaration of source.getImportDeclarations()) {
      const resolved = resolveImport(declaration.getModuleSpecifierValue())
      if ("unsupported" in resolved) {
        throw new Error(`${file} ${resolved.unsupported}`)
      }
      declaration.setModuleSpecifier(resolved.specifier)
    }
    const target = path.join(uiDir, "src", file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, source.getFullText())
  }
}

function findMainFunction(file: SourceFile, exportName: string) {
  const functions = file.getFunctions()
  const exported = functions.filter((fn) => fn.isExported())
  return (
    functions.find((fn) => fn.isDefaultExport()) ??
    exported.find((fn) => fn.getName() === exportName) ??
    exported.at(-1)
  )
}

/** A constant holding data, as opposed to a component or a helper other declarations share. */
function isInlinableData(statement: Statement, main: Node): boolean {
  if (!Node.isVariableStatement(statement)) {
    return false
  }
  return statement.getDeclarations().every((declaration) => {
    const name = declaration.getNameNode()
    if (!Node.isIdentifier(name) || /^[A-Z][a-z]/.test(name.getText())) {
      return false
    }
    return name
      .findReferencesAsNodes()
      .every((reference) => reference.getFirstAncestor((a) => a === main))
  })
}

function isUnused(statement: Statement): boolean {
  const names = declaredNames(statement)
  return (
    Node.isVariableStatement(statement) &&
    names.length > 0 &&
    names.every(
      (name) =>
        Node.isIdentifier(name) && name.findReferencesAsNodes().length === 0
    )
  )
}

function declaredNames(statement: Statement): Node[] {
  if (Node.isVariableStatement(statement)) {
    return statement
      .getDeclarations()
      .map((declaration) => declaration.getNameNode())
      .filter(Node.isIdentifier)
  }
  if (
    Node.isFunctionDeclaration(statement) ||
    Node.isTypeAliasDeclaration(statement) ||
    Node.isInterfaceDeclaration(statement) ||
    Node.isClassDeclaration(statement) ||
    Node.isEnumDeclaration(statement)
  ) {
    const name = statement.getNameNode()
    return name ? [name] : []
  }
  return []
}

function convertPage(owner: string) {
  const project = new Project({
    useInMemoryFileSystem: true,
    compilerOptions: { jsx: 1 /* preserve */, allowJs: false },
  })
  const imports = new Map<string, ModuleImports>()
  const moduleOf = (specifier: string) => {
    if (!imports.has(specifier)) {
      imports.set(specifier, { named: new Map() })
    }
    return imports.get(specifier)!
  }
  /** Which declaration each top-level name of the stories file stands for. */
  const taken = new Map<string, string>([
    ["meta", "local"],
    ["preview", "local"],
  ])
  const demos = demosByOwner.get(owner)!
  const files = new Map(
    demos.map((demo) => [
      demo,
      project.createSourceFile(
        `${demo}.tsx`,
        fs.readFileSync(path.join(demosDir, `${demo}.tsx`), "utf8")
      ),
    ])
  )
  const importedNames = new Set(
    [...files.values()].flatMap((file) =>
      file.getImportDeclarations().flatMap((declaration) => [
        declaration.getDefaultImport()?.getText(),
        declaration.getNamespaceImport()?.getText(),
        ...declaration
          .getNamedImports()
          .map((named) => named.getAliasNode()?.getText() ?? named.getName()),
      ])
    )
  )
  // `dropdown-menu-radio-group` would be exported as `DropdownMenuRadioGroup`, the very component
  // its story imports.
  const exportNames = new Map<string, string>()
  for (const demo of demos) {
    const name = pascalCase(demo)
    const free = [name, `${name}Demo`, `${name}Example`].find(
      (candidate) => !importedNames.has(candidate) && !taken.has(candidate)
    )
    if (!free) {
      throw new Error(`No free export name for the demo "${demo}"`)
    }
    exportNames.set(demo, free)
    taken.set(free, "local")
  }

  const stories: Story[] = []
  const skipped: Skipped[] = []

  for (const demo of demos) {
    const exportName = exportNames.get(demo)!
    const file = files.get(demo)!

    const demoImports: {
      specifier: string
      local: string
      origin: string
      apply: (target: ModuleImports) => void
    }[] = []
    let unsupported: string | undefined
    for (const declaration of file.getImportDeclarations()) {
      const resolved = resolveImport(declaration.getModuleSpecifierValue())
      if ("unsupported" in resolved) {
        unsupported = resolved.unsupported
        break
      }
      const { specifier } = resolved
      const defaultImport = declaration.getDefaultImport()
      if (defaultImport) {
        const local = defaultImport.getText()
        demoImports.push({
          specifier,
          local,
          origin: `${specifier}#default`,
          apply: (target) => (target.defaultName = local),
        })
      }
      const namespaceImport = declaration.getNamespaceImport()
      if (namespaceImport) {
        const local = namespaceImport.getText()
        demoImports.push({
          specifier,
          local,
          origin: `${specifier}#*`,
          apply: (target) => (target.namespaceName = local),
        })
      }
      for (const named of declaration.getNamedImports()) {
        const imported = named.getName()
        const local = named.getAliasNode()?.getText() ?? imported
        const isType = declaration.isTypeOnly() || named.isTypeOnly()
        demoImports.push({
          specifier,
          local,
          origin: `${specifier}#${imported}`,
          apply: (target) => {
            const existing = target.named.get(local)
            target.named.set(local, {
              imported,
              isType: isType && (existing?.isType ?? true),
            })
          },
        })
      }
    }
    const conflict = demoImports.find(
      ({ local, origin }) => taken.has(local) && taken.get(local) !== origin
    )
    if (conflict) {
      unsupported = `imports "${conflict.local}", a name another story of this file already uses`
    }

    const main = unsupported ? undefined : findMainFunction(file, exportName)
    if (!unsupported && !main) {
      unsupported = "has no exported function component"
    }
    if (unsupported) {
      skipped.push({ demo, reason: unsupported })
      continue
    }

    for (const { specifier, local, origin, apply } of demoImports) {
      taken.set(local, origin)
      apply(moduleOf(specifier))
    }

    // A demo that takes props cannot become the body of a story. It stays a
    // component, and the story renders it.
    const takesProps = main!.getParameters().length > 0
    if (takesProps) {
      main!.setIsDefaultExport(false)
    }

    const helpers = file
      .getStatements()
      .filter(
        (statement) =>
          (takesProps || statement !== main) &&
          !Node.isImportDeclaration(statement) &&
          !Node.isExportAssignment(statement) &&
          !(
            Node.isExpressionStatement(statement) &&
            Node.isStringLiteral(statement.getExpression())
          ) &&
          // Demos export metadata for the docs site (`description`) that no code reads.
          !isUnused(statement)
      )
    for (const statement of helpers) {
      // Every export of a stories file is a story, so helpers must not be exported.
      if (Node.isExportable(statement) && statement.isExported()) {
        statement.setIsExported(false)
      }
    }
    const inlined = takesProps
      ? []
      : helpers.filter((statement) => isInlinableData(statement, main!))
    const hoisted = helpers.filter((statement) => !inlined.includes(statement))
    for (const statement of hoisted) {
      for (const name of declaredNames(statement)) {
        const original = name.getText()
        // Another story of the file may import this name: `Calendar`.
        if (taken.has(original) || importedNames.has(original)) {
          const renamed = /^[A-Z]/.test(original)
            ? `${exportName}${original}`
            : `${original}For${exportName}`
          // The prefix keeps a shorthand property meaning what it meant: `{ features }` becomes
          // `{ features: featuresForDataTableRtl }`.
          ;(
            name as unknown as {
              rename(to: string, options: { usePrefixAndSuffixText: boolean }): void
            }
          ).rename(renamed, { usePrefixAndSuffixText: true })
        }
        taken.set(name.getText(), "local")
      }
    }

    const body = main!.getBodyOrThrow()
    const statements = Node.isBlock(body) ? body.getStatements() : []
    const onlyReturn =
      inlined.length === 0 &&
      statements.length === 1 &&
      Node.isReturnStatement(statements[0])
        ? statements[0].getExpression()
        : undefined
    const render = takesProps
      ? `() => <${main!.getName()} />`
      : onlyReturn
        ? `() => (${onlyReturn.getText()})`
      : `() => {\n${[
          ...inlined.map((statement) => statement.getText()),
          body.getText().slice(1, -1).trim(),
        ].join("\n\n")}\n}`

    const suffix = demo === owner ? "" : demo.slice(owner.length + 1)
    stories.push({
      demo,
      exportName,
      name: suffix ? titleCase(suffix) : "Default",
      render,
      hoisted: hoisted.map((statement) => statement.getText()),
    })
  }

  return { stories, skipped, imports }
}

function printImports(imports: Map<string, ModuleImports>): string {
  const rank = (specifier: string) =>
    specifier === "react" ? 0 : specifier.startsWith("@/") ? 2 : 1
  return [...imports.entries()]
    .sort(
      ([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0)
    )
    .flatMap(([specifier, { defaultName, namespaceName, named }]) => {
      const lines: string[] = []
      if (namespaceName) {
        lines.push(`import * as ${namespaceName} from "${specifier}"`)
      }
      const names = [...named.entries()]
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([local, { imported, isType }]) =>
          [isType ? "type " : "", imported, imported === local ? "" : ` as ${local}`].join("")
        )
      if (defaultName || names.length > 0) {
        const clause = [
          defaultName,
          names.length > 0 ? `{ ${names.join(", ")} }` : undefined,
        ]
          .filter(Boolean)
          .join(", ")
        lines.push(`import ${clause} from "${specifier}"`)
      }
      return lines
    })
    .join("\n")
}

/**
 * The component a page documents: `DropdownMenu` from `dropdown-menu.tsx`. A module without an
 * export of that name documents its first component: `ChartContainer` from `chart.tsx`.
 */
function componentOf(slug: string): string | undefined {
  if (!hasUiModule(slug)) {
    return undefined
  }
  const source = fs.readFileSync(path.join(outDir, `${slug}.tsx`), "utf8")
  const exported = [
    ...source.matchAll(/export\s+(?:function|const)\s+([A-Z]\w*)/g),
    ...[...source.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((list) =>
      [...list[1].matchAll(/(?:^|,)\s*([A-Z]\w*)\s*(?=,|$)/g)]
    ),
  ].map((match) => match[1])
  return exported.includes(pascalCase(slug)) ? pascalCase(slug) : exported[0]
}

/** Drops the imports a demo declares and never uses, then formats like the project does. */
async function format(file: string, source: string) {
  const organized = new Project({
    useInMemoryFileSystem: true,
    compilerOptions: { jsx: 1 /* preserve */ },
  })
    .createSourceFile("stories.tsx", source)
    .organizeImports()
    .getFullText()
  const config = await prettier.resolveConfig(file)
  return prettier.format(organized, { ...config, filepath: file, plugins: [] })
}

const storiesNamespace = (slug: string) => `${pascalCase(slug)}Stories`

const selected = new Set(onlyPages.length > 0 ? onlyPages : pages.keys())
// A page can embed a demo another page owns, and then needs that page's stories too.
for (const slug of selected) {
  for (const { demo } of pages.get(slug)?.previews ?? []) {
    selected.add(ownerOf(demo))
  }
}

copySupportFiles()

const converted = new Map<string, ReturnType<typeof convertPage>>()
for (const slug of selected) {
  if (!pages.has(slug)) {
    throw new Error(`There is no page "${slug}"`)
  }
  converted.set(slug, convertPage(slug))
}

const report: Record<string, unknown> = {}
for (const slug of selected) {
  const page = pages.get(slug)!
  const { stories, skipped, imports } = converted.get(slug)!
  const title = `Components/${page.title}`
  const component = componentOf(slug)
  const hasStories = stories.length > 0

  if (hasStories) {
    if (component) {
      const module = imports.get(`@/components/ui/${slug}`) ?? { named: new Map() }
      module.named.set(component, { imported: component, isType: false })
      imports.set(`@/components/ui/${slug}`, module)
    }
    const source = [
      printImports(imports),
      `import preview from "#.storybook/preview"`,
      "",
      `const meta = preview.meta({ title: ${JSON.stringify(title)}, ${
        component ? `component: ${component},` : ""
      } })`,
      ...stories.flatMap(({ exportName, name, render, hoisted }) => [
        ...hoisted,
        `export const ${exportName} = meta.story({ name: ${JSON.stringify(
          name
        )}, render: ${render} })`,
      ]),
    ].join("\n\n")
    const file = path.join(outDir, `${slug}.stories.tsx`)
    fs.writeFileSync(file, await format(file, source))
  }

  const referenced = new Set<string>()
  const missing: Skipped[] = []
  const body = page.body.replace(PREVIEW_PATTERN, (_, attributes: string) => {
    const demo = attributes.match(/\bname="([^"]+)"/)![1]
    const owner = ownerOf(demo)
    const story = converted
      .get(owner)!
      .stories.find((candidate) => candidate.demo === demo)
    if (!story) {
      const reason =
        converted.get(owner)!.skipped.find((entry) => entry.demo === demo)
          ?.reason ?? "unknown"
      missing.push({ demo, reason })
      return `{/* The preview "${demo}" is not imported yet: it ${reason}. */}`
    }
    referenced.add(owner)
    const rest = attributes
      // `description` and `title` are metadata for shadcn's registry.
      .replace(/\b(name|styleName|description|title)="[^"]*"/g, "")
      // A block is a whole layout, which shadcn shows in a frame of its own.
      .replace(/\btype="block"/, 'previewClassName="h-[32rem] p-0"')
      .replace(/\s+/g, " ")
      .trim()
    return `<Canvas of={${storiesNamespace(owner)}.${story.exportName}}${
      rest ? ` ${rest}` : ""
    } />`
  })

  const mdx = [
    // The import of `Canvas` is needed although Storybook renders the one of
    // `docs.components` in its place: without it that one renders itself
    // twice, and the box of the story reads the inner one, which has no props.
    `import { Canvas, Meta } from "@storybook/addon-docs/blocks"`,
    "",
    ...[...referenced]
      .sort()
      .map(
        (owner) =>
          `import * as ${storiesNamespace(owner)} from "./${owner}.stories"`
      ),
    "",
    hasStories
      ? `<Meta of={${storiesNamespace(slug)}} />`
      : `<Meta title=${JSON.stringify(title)} />`,
    "",
    `# ${page.title}`,
    "",
    page.description,
    "",
    body.trimStart(),
  ].join("\n")
  fs.writeFileSync(path.join(outDir, `${slug}.mdx`), mdx)

  report[slug] = {
    stories: stories.length,
    storiesWithHoistedHelpers: stories.filter((story) => story.hoisted.length > 0)
      .length,
    skipped,
    previewsLeftOut: missing,
  }
}

/** Copies the files of the docs site's `public` folder that the generated content refers to. */
function copyPublicFiles() {
  const generated = fs
    .readdirSync(outDir)
    .filter((file) => file.endsWith(".stories.tsx") || file.endsWith(".mdx"))
    .map((file) => fs.readFileSync(path.join(outDir, file), "utf8"))
    .join("\n")
  const paths = new Set(
    [...generated.matchAll(/["'`](\/[\w./-]+\.(?:png|jpe?g|svg|webp|gif|avif))/g)].map(
      (match) => match[1]
    )
  )
  for (const file of paths) {
    const source = path.join(appDir, "public", file)
    if (!fs.existsSync(source)) {
      console.warn(`Not in shadcn's public folder, so it will not load: ${file}`)
      continue
    }
    const target = path.join(uiDir, "public", file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(source, target)
  }
}
copyPublicFiles()

const summary = Object.values(report) as {
  stories: number
  storiesWithHoistedHelpers: number
  skipped: Skipped[]
  previewsLeftOut: Skipped[]
}[]
const reasons = new Map<string, number>()
for (const { skipped } of summary) {
  for (const { reason } of skipped) {
    const kind = reason.replace(/"[^"]*"/g, '"…"')
    reasons.set(kind, (reasons.get(kind) ?? 0) + 1)
  }
}
fs.writeFileSync(
  path.join(import.meta.dirname, "import-report.json"),
  `${JSON.stringify(report, null, 2)}\n`
)
console.log(
  JSON.stringify(
    {
      pages: summary.length,
      stories: summary.reduce((total, page) => total + page.stories, 0),
      storiesWithHoistedHelpers: summary.reduce(
        (total, page) => total + page.storiesWithHoistedHelpers,
        0
      ),
      demosSkipped: summary.reduce(
        (total, page) => total + page.skipped.length,
        0
      ),
      previewsLeftOut: summary.reduce(
        (total, page) => total + page.previewsLeftOut.length,
        0
      ),
      skippedByReason: Object.fromEntries(
        [...reasons.entries()].sort(([, a], [, b]) => b - a)
      ),
    },
    null,
    2
  )
)
