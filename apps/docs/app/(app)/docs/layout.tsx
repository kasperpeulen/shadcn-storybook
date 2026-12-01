import { getFirstPreviews, getSource } from "@/lib/source"
import { DocsSidebar } from "@/components/docs-sidebar"
import { StoryPreloader } from "@/components/story-preloader"
import { SidebarProvider } from "@/registry/new-york-v4/ui/sidebar"

export default async function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const source = await getSource()

  return (
    <div className="container-wrapper flex flex-1 flex-col px-2">
      <SidebarProvider
        className="min-h-min flex-1 items-start px-0 [--top-spacing:0] lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] lg:[--top-spacing:calc(var(--spacing)*4)] 3xl:fixed:container 3xl:fixed:px-3"
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
          } as React.CSSProperties
        }
      >
        <StoryPreloader previews={await getFirstPreviews()} />
        <DocsSidebar tree={source.pageTree} />
        <div className="h-full w-full">{children}</div>
      </SidebarProvider>
    </div>
  )
}
