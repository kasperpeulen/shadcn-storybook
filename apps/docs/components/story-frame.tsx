"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { cn } from "cn"

import { attach, prepare, release, type Inputs } from "@/lib/story-frames"

export type StoryFrameProps = Omit<Inputs, "chromeless"> & {
  /** The iframe URL of the story. */
  src: string
  title: string
  chromeLessOnMobile?: boolean
  /** One of the first previews of a page. */
  priority?: boolean
}

/** The place of a story in a page: a slot that holds an iframe of the pool. */
export function StoryFrame({
  src,
  title,
  priority = false,
  chromeLessOnMobile,
  story,
  className,
  previewClassName,
  align,
  direction,
}: StoryFrameProps) {
  const slot = React.useRef<HTMLDivElement>(null)
  const page = usePathname()
  const chromeless = chromeLessOnMobile ? "" : undefined
  const inputs = React.useMemo<Inputs>(
    () => ({ story, className, previewClassName, align, direction, chromeless }),
    [story, className, previewClassName, align, direction, chromeless]
  )

  // Going to this page waits until its first stories are on screen in an
  // iframe of the pool, so the page appears with them in place.
  if (priority && typeof window !== "undefined") {
    const ready = prepare(page, inputs)
    if (ready) React.use(ready)
  }

  React.useLayoutEffect(() => {
    const element = slot.current!
    let frame: HTMLIFrameElement | undefined

    const show = () => {
      frame = attach(element, page, inputs, src)
      frame.title = title
    }

    // A preview gets its iframe one viewport ahead of the screen, so it has
    // its story and its height before it scrolls into view. One that starts
    // there gets it right away: an observer would report it a frame later.
    const ahead = window.innerHeight
    const { top, bottom } = element.getBoundingClientRect()
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        near.disconnect()
        show()
      },
      { rootMargin: `${ahead}px 0px` }
    )
    if (top < window.innerHeight + ahead && bottom > -ahead) show()
    else near.observe(element)

    const resize = new ResizeObserver(() => {
      if (frame) frame.dataset.width = String(element.clientWidth)
    })
    resize.observe(element)

    // A layout effect: its cleanup runs while the slot is still in the
    // document, and an iframe that leaves the document loses its page.
    return () => {
      near.disconnect()
      resize.disconnect()
      if (frame) release(frame)
    }
  }, [src, title, page, inputs])

  return (
    <div
      ref={slot}
      // The height of shadcn's preview box, so the page does not move when
      // the story arrives. `h-auto` is only known once the story has rendered.
      // It is that box for the page: a page that sets the height from the
      // outside, with a class such as `[&_.preview]:h-auto`, reaches it here.
      className={cn(
        "preview h-72 overflow-hidden",
        previewClassName
          ?.split(/\s+/)
          .filter((name) => /(^|:)(min-|max-)?h-/.test(name))
      )}
    />
  )
}
