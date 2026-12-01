import type { StructuredData } from "fumadocs-core/mdx-plugins"
import { loader, source, type MetaData } from "fumadocs-core/source"

import { compileMdx, firstPreviews } from "@/lib/mdx"
import type { Inputs } from "@/lib/story-frames"
import { getStorybook, type DocsPage } from "@/lib/storybook"

// The components index is the one page that is not authored in Storybook: it
// lists what the SDK reports.
const COMPONENTS_INDEX = `## All Components

<ComponentsList />
`

export type PageData = {
  title: string
  description: string
  /** The MDX source, compiled when the page is rendered. See lib/mdx.ts. */
  body: string
  /** The search index entry of the page. */
  structuredData?: () => Promise<StructuredData>
  /** Set for pages that come from a Storybook MDX file. */
  storybook?: DocsPage
}

function page(path: string, data: PageData) {
  return {
    type: "page" as const,
    path,
    data: {
      ...data,
      structuredData: async () => (await compileMdx(data)).structuredData,
    },
  }
}

async function load() {
  const { pages } = await getStorybook()

  return loader({
    baseUrl: "/docs",
    source: source<PageData, MetaData>({
      metas: [
        {
          type: "meta",
          path: "meta.json",
          data: { root: true, pages: ["components"] },
        },
        {
          type: "meta",
          path: "components/meta.json",
          data: { title: "Components", pages: ["..."] },
        },
        {
          type: "meta",
          path: "components/base/meta.json",
          data: { title: "Base UI", pages: pages.map((page) => page.slug) },
        },
      ],
      pages: [
        page("components/index.mdx", {
          title: "Components",
          description:
            "Here you can find all the components available in the library. We are working on adding more components.",
          body: COMPONENTS_INDEX,
        }),
        ...pages.map((storybook) =>
          page(`components/base/${storybook.slug}.mdx`, {
            title: storybook.title,
            description: storybook.description,
            body: storybook.body,
            storybook,
          })
        ),
      ],
    }),
  })
}

export type Source = Awaited<ReturnType<typeof load>>

// Once per process, like getStorybook.
let loaded: ReturnType<typeof load> | undefined
export const getSource = () => (loaded ??= load())

async function loadPreviews() {
  const source = await getSource()
  const entries = await Promise.all(
    source
      .getPages()
      .map(async (page) => [page.url, await firstPreviews(page.data)] as const)
  )
  return Object.fromEntries(
    entries.filter(([, previews]) => previews.length > 0)
  ) satisfies Record<string, Inputs[]>
}

/** The first previews of every page, by pathname. */
let previews: ReturnType<typeof loadPreviews> | undefined
export const getFirstPreviews = () => (previews ??= loadPreviews())
