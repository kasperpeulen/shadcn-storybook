import Link from "next/link"

import { getStorybook } from "@/lib/storybook"

// Every component page the Storybook SDK reports.
export async function ComponentsList() {
  const { pages } = await getStorybook()

  return (
    <div
      data-not-typeset
      className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-x-8 lg:gap-x-16 lg:gap-y-6 xl:gap-x-20"
    >
      {pages.map((page) => (
        <Link
          key={page.slug}
          href={`/docs/components/base/${page.slug}`}
          className="inline-flex items-center gap-2 text-lg font-medium underline-offset-4 hover:underline md:text-base"
        >
          {page.title}
        </Link>
      ))}
    </div>
  )
}
