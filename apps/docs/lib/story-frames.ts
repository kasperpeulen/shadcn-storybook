// The pool of Storybook iframes behind the previews.
//
// One live Storybook preview can show any story, so the iframes are reused. A
// preview takes one from the pool and gives it back when its page goes away,
// and the next page shows its stories without loading Storybook again.
//
// An iframe in the pool can also be prepared: asked to render a story before
// the preview that will show it exists. That happens when a reader points at
// a link, and again when the page behind it renders, so the page appears with
// its first stories in place.
//
// The data attributes of the iframe element are the whole interface with
// Storybook. Its preview reads its inputs from them and reacts when they
// change, and writes `data-shown` when a story is on screen. See
// packages/ui/.storybook/embed.tsx.

declare global {
  interface Element {
    // Newer than the DOM types of this TypeScript version.
    moveBefore(node: Node, child: Node | null): void
  }
}

export type Inputs = {
  story: string
  // The props of shadcn's <ComponentPreview>. The preview box itself is
  // rendered inside the iframe.
  className?: string
  previewClassName?: string
  align?: "center" | "start" | "end"
  direction?: "ltr" | "rtl"
  chromeless?: ""
}

/** How many previews at the top of a page are prepared. */
export const PRIORITY = 2

const POOL_SIZE = 16
const pool: HTMLIFrameElement[] = []
const prepared = new Map<
  HTMLIFrameElement,
  { page: string; key: string; ready: Promise<void> }
>()

// An iframe only keeps its document when it is moved with `moveBefore`. In a
// browser without it, every preview loads its own iframe.
const canMove =
  typeof Element !== "undefined" && "moveBefore" in Element.prototype

const keyOf = (inputs: Inputs) =>
  JSON.stringify([
    inputs.story,
    inputs.className,
    inputs.previewClassName,
    inputs.align,
    inputs.direction,
    inputs.chromeless,
  ])

/** Where iframes wait: laid out as wide as the page, but not visible. */
function parking() {
  const id = "story-frames"
  let element = document.getElementById(id)
  if (!element) {
    element = document.createElement("div")
    element.id = id
    element.style.cssText =
      "position:fixed;top:0;left:0;width:100vw;height:0;overflow:hidden;visibility:hidden"
    document.body.append(element)
  }
  return element
}

function setInputs(frame: HTMLIFrameElement, inputs: Inputs, width: number) {
  // As wide as the page and clipped to its slot, so breakpoints in the story
  // respond to the page.
  frame.className = "block h-full w-screen max-w-none"
  for (const [name, value] of Object.entries({
    className: undefined,
    previewClassName: undefined,
    align: undefined,
    direction: undefined,
    chromeless: undefined,
    ...inputs,
    width: String(width),
  })) {
    if (value === undefined) delete frame.dataset[name]
    else frame.dataset[name] = value
  }
}

/** Resolves when the iframe shows the story, or after `patience` ms. */
function shown(frame: HTMLIFrameElement, story: string, patience: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      observer.disconnect()
      clearTimeout(timer)
      resolve()
    }
    const check = () => frame.dataset.shown === story && done()
    const observer = new MutationObserver(check)
    const timer = setTimeout(done, patience)
    observer.observe(frame, { attributeFilter: ["data-shown"] })
    check()
  })
}

const preparedFor = (page: string, key: string) =>
  pool.find((frame) => {
    const state = prepared.get(frame)
    return state?.page === page && state.key === key
  })

/** An iframe that no preview of this page is waiting for. */
const idleFor = (page: string) =>
  pool.find((frame) => prepared.get(frame)?.page !== page)

/**
 * Has an iframe of the pool render a preview of a page. Resolves when the
 * story is on screen in it, and is undefined when the pool has no iframe to
 * spare.
 */
export function prepare(page: string, inputs: Inputs) {
  const key = keyOf(inputs)
  let frame = preparedFor(page, key)
  if (!frame) {
    frame = idleFor(page)
    if (!frame) return undefined
    const width = document.querySelector("[data-slot=preview]")?.clientWidth
    setInputs(frame, inputs, width ?? window.innerWidth)
    prepared.set(frame, {
      page,
      key,
      ready: shown(frame, inputs.story, 500),
    })
  }
  return prepared.get(frame)!.ready
}

/** Puts an iframe that shows the preview in its slot. */
export function attach(
  slot: HTMLElement,
  page: string,
  inputs: Inputs,
  /** The iframe URL of the story, for when the pool is empty. */
  src: string
) {
  const ready = preparedFor(page, keyOf(inputs))
  const frame = ready ?? idleFor(page) ?? document.createElement("iframe")
  const reused = pool.includes(frame)

  if (reused) pool.splice(pool.indexOf(frame), 1)
  prepared.delete(frame)
  if (ready) frame.dataset.width = String(slot.clientWidth)
  else setInputs(frame, inputs, slot.clientWidth)

  if (reused) {
    slot.moveBefore(frame, null)
  } else {
    frame.src = src
    slot.append(frame)
  }
  // Not while the page is still loading its own previews.
  setTimeout(() => keepSpares(src, inputs.story), 1000)
  return frame
}

/** Takes an iframe out of its slot, while the slot is still in the document. */
export function release(frame: HTMLIFrameElement) {
  if (canMove && pool.length < POOL_SIZE) {
    parking().moveBefore(frame, null)
    pool.push(frame)
  } else {
    frame.remove()
  }
}

/** Keeps loaded iframes in the pool, for the next page to prepare. */
function keepSpares(src: string, story: string) {
  if (!canMove || parking().childElementCount >= PRIORITY) return
  const frame = document.createElement("iframe")
  setInputs(frame, { story }, window.innerWidth)
  frame.src = src
  parking().append(frame)
  void shown(frame, story, 30_000).then(() => {
    if (frame.dataset.shown !== story) return frame.remove()
    pool.push(frame)
    keepSpares(src, story)
  })
}
