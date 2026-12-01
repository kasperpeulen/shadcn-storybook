import { siteConfig } from "@/lib/config"

export function SiteFooter() {
  return (
    <footer className="group-has-[.docs-nav]/body:pb-20 group-has-[.docs-nav]/body:sm:pb-0">
      <div className="container-wrapper px-4 xl:px-6">
        <div className="flex h-(--footer-height) items-center justify-between">
          <div className="w-full px-1 text-center text-xs leading-loose text-muted-foreground sm:text-sm">
            Unofficial prototype, not affiliated with shadcn or Vercel. It
            renders the{" "}
            <a
              href="https://ui.shadcn.com/docs/components"
              target="_blank"
              rel="noreferrer"
              className="font-medium underline underline-offset-4"
            >
              shadcn/ui
            </a>{" "}
            docs from Storybook data, in a fork of the shadcn/ui docs site (
            <a
              href="https://github.com/shadcn-ui/ui/blob/main/LICENSE.md"
              target="_blank"
              rel="noreferrer"
              className="font-medium underline underline-offset-4"
            >
              MIT
            </a>
            ). Browse the{" "}
            <a
              href={siteConfig.links.storybook}
              className="font-medium underline underline-offset-4"
            >
              Storybook
            </a>{" "}
            it is rendered from. The source is on{" "}
            <a
              href={siteConfig.links.github}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline underline-offset-4"
            >
              GitHub
            </a>
            .
          </div>
        </div>
      </div>
    </footer>
  )
}
