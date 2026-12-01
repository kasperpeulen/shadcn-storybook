import { createFromSource } from "fumadocs-core/search/server"

import { getSource } from "@/lib/source"

// The search index over the Storybook-sourced pages, exported as a static
// file and queried in the browser.
export const dynamic = "force-static"

export async function GET() {
  return createFromSource(await getSource()).staticGET()
}
