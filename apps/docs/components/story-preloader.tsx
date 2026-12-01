"use client"

import * as React from "react"

import { prepare, type Inputs } from "@/lib/story-frames"

// Prepares the first stories of a page when a reader points at a link to it,
// which is some time before the click. So going there does not have to wait
// for Storybook to load the story's code.
export function StoryPreloader({
  previews,
}: {
  /** The first previews of every page, by pathname. */
  previews: Record<string, Inputs[]>
}) {
  React.useEffect(() => {
    const onIntent = (event: Event) => {
      const link = (event.target as Element).closest?.("a[href]")
      if (!(link instanceof HTMLAnchorElement)) return
      if (link.origin !== window.location.origin) return
      for (const inputs of previews[link.pathname] ?? []) {
        prepare(link.pathname, inputs)
      }
    }
    const options = { passive: true }
    document.addEventListener("pointerover", onIntent, options)
    document.addEventListener("touchstart", onIntent, options)
    document.addEventListener("focusin", onIntent, options)
    return () => {
      document.removeEventListener("pointerover", onIntent)
      document.removeEventListener("touchstart", onIntent)
      document.removeEventListener("focusin", onIntent)
    }
  }, [previews])

  return null
}
