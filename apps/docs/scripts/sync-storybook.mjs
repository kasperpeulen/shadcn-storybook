// Copies the built Storybook into public/storybook, so the site serves it
// from its own origin and previews can iframe /storybook/iframe.html.
import { cp, rm, stat } from "node:fs/promises"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const storybookStatic = path.resolve(
  root,
  process.env.STORYBOOK_DIR ?? "../../packages/ui",
  "storybook-static"
)
const target = path.join(root, "public/storybook")

if (!(await stat(path.join(storybookStatic, "iframe.html")).catch(() => null))) {
  console.error(
    `No built Storybook in ${storybookStatic}.\nRun: pnpm --filter @shadcn-storybook/ui build-storybook`
  )
  process.exit(1)
}

await rm(target, { recursive: true, force: true })
await cp(storybookStatic, target, { recursive: true })
console.log(`Synced ${storybookStatic} to public/storybook`)
