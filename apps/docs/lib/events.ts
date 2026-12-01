// shadcn's site tracks these with Vercel Analytics. This site tracks nothing.
export type Event = {
  name: string
  properties?: Record<string, string | number | boolean | null>
}

export function trackEvent(_event: Event) {}
