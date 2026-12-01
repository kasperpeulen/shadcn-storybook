import { cn } from "cn"

import { siteConfig } from "@/lib/config"
import { Button } from "@/registry/new-york-v4/ui/button"

// Sits where shadcn's docs show their Vercel "Deploy" card.
export function PrototypeNotice({ className }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative flex flex-col gap-2 rounded-2xl bg-surface p-6 text-sm text-surface-foreground",
        className
      )}
    >
      <div className="text-base leading-tight font-semibold text-balance">
        Unofficial prototype
      </div>
      <div className="text-muted-foreground">
        This is not the shadcn/ui site.
      </div>
      <div className="text-muted-foreground">
        It renders the shadcn/ui docs from Storybook data: every page, snippet
        and preview comes from a Storybook.
      </div>
      <Button size="sm" asChild className="mt-2 w-fit">
        <a href={siteConfig.links.storybook}>Open Storybook</a>
      </Button>
    </div>
  )
}
