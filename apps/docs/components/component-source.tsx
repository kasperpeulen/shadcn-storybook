import { readFile } from "node:fs/promises"
import * as React from "react"
import { cn } from "cn"

import { highlightCode } from "@/lib/highlight-code"
import { getStorybook } from "@/lib/storybook"
import { CodeCollapsibleWrapper } from "@/components/code-collapsible-wrapper"
import { CopyButton } from "@/components/copy-button"
import { getIconForLanguageExtension } from "@/components/icons"

// <ComponentSource name="button" title="components/ui/button.tsx" /> shows the
// source of the component that the page with that name documents. Storybook
// knows the file, not its contents, so it is read from disk at build time.
export async function ComponentSource({
  name,
  ...props
}: Omit<React.ComponentProps<typeof SourceCode>, "code"> & { name: string }) {
  const { pages } = await getStorybook()
  const filePath = pages.find((page) => page.slug === name)?.component
    ?.reactComponentMeta?.filePath

  if (!filePath) {
    return null
  }

  return <SourceCode code={await readFile(filePath, "utf8")} {...props} />
}

export async function SourceCode({
  code,
  title,
  language,
  collapsible = true,
  className,
  maxLines,
}: {
  code: string
  title?: string
  language?: string
  collapsible?: boolean
  className?: string
  maxLines?: number
}) {
  // Truncate code if maxLines is set.
  if (maxLines) {
    code = code.split("\n").slice(0, maxLines).join("\n")
  }

  const lang = language ?? title?.split(".").pop() ?? "tsx"
  const highlightedCode = await highlightCode(code, lang)

  if (!collapsible) {
    return (
      <div className={cn("relative", className)}>
        <ComponentCode
          code={code}
          highlightedCode={highlightedCode}
          language={lang}
          title={title}
        />
      </div>
    )
  }

  return (
    <CodeCollapsibleWrapper className={className}>
      <ComponentCode
        code={code}
        highlightedCode={highlightedCode}
        language={lang}
        title={title}
      />
    </CodeCollapsibleWrapper>
  )
}

function ComponentCode({
  code,
  highlightedCode,
  language,
  title,
}: {
  code: string
  highlightedCode: string
  language: string
  title: string | undefined
}) {
  return (
    <figure data-rehype-pretty-code-figure="" className="[&>pre]:max-h-96">
      {title && (
        <figcaption
          data-rehype-pretty-code-title=""
          className="flex items-center gap-2 text-code-foreground [&_svg]:size-4 [&_svg]:text-code-foreground [&_svg]:opacity-70"
          data-language={language}
        >
          {getIconForLanguageExtension(language)}
          {title}
        </figcaption>
      )}
      <CopyButton value={code} />
      <div
        data-not-typeset
        dangerouslySetInnerHTML={{ __html: highlightedCode }}
      />
    </figure>
  )
}
