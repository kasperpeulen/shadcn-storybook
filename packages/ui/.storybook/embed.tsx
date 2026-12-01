import type { ReactNode } from "react"
import { addons } from "storybook/preview-api"

import { cn } from "../src/lib/utils"

import "./embed.css"

// Embedded mode, for a docs site that shows stories in iframes inside its own
// pages (`iframe.html?id=<story>&viewMode=story&embed`).
//
// The story then behaves like a part of the page around it, and the data
// attributes of the iframe element are its inputs:
//
//   <iframe data-story="components-button--button-demo" data-width="638"
//           data-align="start" data-preview-class-name="h-96" ...>
//
// The page changes them to show another story in the same iframe, which is
// much faster than loading Storybook again. `data-shown` is the output: the
// story that is on screen. Reading and writing them needs access to the page,
// so the Storybook must be served from the same origin.
const frame = window.frameElement as HTMLElement | null

export const isEmbedded =
  frame !== null && new URLSearchParams(window.location.search).has("embed")

if (isEmbedded) {
  const root = document.documentElement
  const host = window.parent.document.documentElement
  const inputs = frame!.dataset
  const channel = addons.getChannel()

  root.dataset.embed = ""

  // Same design tokens as the page.
  await import("../../../apps/docs/app/theme.css")

  // Same light/dark mode as the page, which toggles a `dark` class on <html>.
  const followTheme = () => {
    const dark = host.classList.contains("dark")
    root.classList.toggle("dark", dark)
    root.style.colorScheme = dark ? "dark" : "light"
  }
  followTheme()
  new MutationObserver(followTheme).observe(host, {
    attributes: true,
    attributeFilter: ["class"],
  })

  // Same breakpoints as the page. Media queries of an iframe look at the
  // iframe, not at the page. So the page makes the iframe as wide as its own
  // viewport and clips it to its preview box, and the story is laid out in the
  // width of that box.
  const followWidth = () =>
    root.style.setProperty("--embed-width", `${inputs.width}px`)
  followWidth()

  // Nothing is visible until the story the page asked for has rendered: not
  // Storybook's loading state, and not the story this iframe showed before.
  let story = inputs.story
  root.dataset.pending = ""

  new MutationObserver((mutations) => {
    followWidth()
    if (inputs.story !== story) {
      story = inputs.story
      root.dataset.pending = ""
      channel.emit("setCurrentStory", { storyId: story, viewMode: "story" })
    } else if (mutations.some((m) => m.attributeName !== "data-width")) {
      // The same story with other props, in another preview.
      channel.emit("forceReRender")
    }
  }).observe(frame!, {
    attributeFilter: [
      "data-story",
      "data-width",
      "data-align",
      "data-direction",
      "data-class-name",
      "data-preview-class-name",
      "data-chromeless",
    ],
  })

  // A story is on screen as soon as its rendering phase is over. `storyRendered`
  // comes 100ms after that, which is most of the time a switch takes.
  const reveal = () => {
    delete root.dataset.pending
    followHeight()
    inputs.shown = story
  }
  channel.on("storyRenderPhaseChanged", ({ newPhase, storyId }) => {
    const rendering = ["preparing", "loading", "beforeEach", "rendering"]
    if (storyId === story && !rendering.includes(newPhase)) reveal()
  })
  channel.on("storyMissing", reveal)

  // The preview box decides its own height (see below), the iframe follows.
  const followHeight = () => {
    if (!("pending" in root.dataset) && document.body.offsetHeight > 0) {
      frame!.style.height = `${document.body.offsetHeight}px`
    }
  }
  new ResizeObserver(followHeight).observe(document.body)
}

// The preview box of shadcn's docs, which every story is rendered in. Many
// demos are written for it: `w-full max-w-sm` only has a width inside a box
// that has one.
//
// Its props are those of shadcn's <ComponentPreview>. They are data attributes
// of the element around the story: the iframe in a docs site, and the block
// around a <Canvas> in Storybook's own docs (see docs-components.tsx).
export function PreviewBox({
  canvasElement,
  children,
}: {
  canvasElement: HTMLElement
  children: ReactNode
}) {
  const host = isEmbedded
    ? frame
    : canvasElement.closest<HTMLElement>("[data-preview]")
  const { direction, className, align, chromeless, previewClassName } =
    host?.dataset ?? {}

  return (
    <div dir={direction ?? "ltr"} className={cn("contents", className)}>
      <div
        data-align={align ?? "center"}
        data-chromeless={chromeless !== undefined}
        className={cn(
          "preview relative flex w-full justify-center p-10 data-[align=center]:items-center data-[align=end]:items-start data-[align=start]:items-start data-[chromeless=true]:h-auto data-[chromeless=true]:p-0 sm:data-[align=end]:items-end",
          // A story on its own canvas has no props that say how tall it is,
          // so there the box grows with it.
          host ? "h-72" : "min-h-72",
          previewClassName
        )}
      >
        {children}
      </div>
    </div>
  )
}
