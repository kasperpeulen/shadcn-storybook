import { readFile } from "node:fs/promises"
import path from "node:path"
import { format } from "prettier"
import ts from "typescript"

import { STORYBOOK_DIR, type Component, type Story } from "@/lib/storybook"

// The code shown under a preview: the story's snippet with the imports it
// needs, formatted like shadcn's demos.
//
// The SDK has one combined import block per component, and only for the
// components that the stories render: helpers and hooks such as
// `buttonVariants` are missing. So the imports are taken from the stories file
// itself, narrowed down to the names the snippet uses.
export async function getStoryCode(component: Component, story: Story) {
  const snippet = story.snippet ?? ""
  const storiesFile = await readFile(
    path.join(STORYBOOK_DIR, component.path),
    "utf8"
  )
  const code = `${usedImports(storiesFile, snippet)}\n\n${snippet}`

  try {
    const formatted = await format(code, {
      parser: "typescript",
      semi: false,
      trailingComma: "es5",
      plugins: ["@ianvs/prettier-plugin-sort-imports"],
      importOrder: [
        "^(react/(.*)$)|^(react$)",
        "<THIRD_PARTY_MODULES>",
        "",
        "^@/",
        "",
        "^[./]",
      ],
      importOrderParserPlugins: ["typescript", "jsx"],
    })
    return formatted.trim()
  } catch {
    return code.trim()
  }
}

const parse = (source: string) =>
  ts.createSourceFile("story.tsx", source, ts.ScriptTarget.Latest, true)

/** The names a snippet refers to, as opposed to the words in its strings and text. */
function referencedNames(snippet: string) {
  const names = new Set<string>()
  const visit = (node: ts.Node) => {
    const { parent } = node
    const isReference =
      ts.isIdentifier(node) &&
      !(ts.isPropertyAccessExpression(parent) && parent.name === node) &&
      !(ts.isPropertyAssignment(parent) && parent.name === node) &&
      !ts.isJsxAttribute(parent)
    if (isReference) names.add(node.text)
    ts.forEachChild(node, visit)
  }
  visit(parse(snippet))
  return names
}

function usedImports(storiesFile: string, snippet: string) {
  const used = referencedNames(snippet)

  return parse(storiesFile)
    .statements.filter(ts.isImportDeclaration)
    .flatMap((declaration) => {
      const clause = declaration.importClause
      const bindings = clause?.namedBindings
      const names = [
        ...(clause?.name && used.has(clause.name.text) ? [clause.name.text] : []),
        ...(bindings && ts.isNamespaceImport(bindings) && used.has(bindings.name.text)
          ? [`* as ${bindings.name.text}`]
          : []),
      ]
      const named =
        bindings && ts.isNamedImports(bindings)
          ? bindings.elements
              .filter((element) => used.has(element.name.text))
              .map((element) => element.getText())
          : []

      if (names.length + named.length === 0) return []
      return [
        `import ${clause?.isTypeOnly ? "type " : ""}${[
          ...names,
          ...(named.length > 0 ? [`{ ${named.join(", ")} }`] : []),
        ].join(", ")} from ${declaration.moduleSpecifier.getText()}`,
      ]
    })
    .join("\n")
}
