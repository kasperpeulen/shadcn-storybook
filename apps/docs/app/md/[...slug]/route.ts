import { notFound } from "next/navigation"

import { getStorybook } from "@/lib/storybook"

// "View as Markdown": /md/components/base/button.md is the Storybook SDK's own
// markdown rendering of the component (props, stories, docs).
export const dynamic = "force-static"

export async function generateStaticParams() {
  const { pages } = await getStorybook()

  return pages.map((page) => ({
    slug: ["components", "base", `${page.slug}.md`],
  }))
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await params
  const { pages } = await getStorybook()
  const page = pages.find((page) => `${page.slug}.md` === slug.at(-1))

  if (!page) {
    notFound()
  }

  return new Response(page.markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  })
}
