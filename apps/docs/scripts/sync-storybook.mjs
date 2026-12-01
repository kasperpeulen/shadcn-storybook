// Copies the built Storybook into public/storybook, so the site serves it
// from its own origin and previews can iframe /storybook/iframe.html.
//
// The Storybook project's own public files are also served from the root of
// the site, because stories and pages refer to them by absolute path
// (/avatars/02.png).
import { cp, rm, stat } from "node:fs/promises"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const storybook = path.resolve(
  root,
  process.env.STORYBOOK_DIR ?? "../../packages/ui"
)
const storybookStatic = path.join(storybook, "storybook-static")
const target = path.join(root, "public/storybook")

if (!(await stat(path.join(storybookStatic, "iframe.html")).catch(() => null))) {
  console.error(
    `No built Storybook in ${storybookStatic}.\nRun: pnpm --filter @shadcn-storybook/ui build-storybook`
  )
  process.exit(1)
}

await rm(target, { recursive: true, force: true })
await cp(storybookStatic, target, { recursive: true })
if (await stat(path.join(storybook, "public")).catch(() => null)) {
  await cp(path.join(storybook, "public"), path.join(root, "public"), {
    recursive: true,
  })
}
console.log(`Synced ${storybookStatic} to public/storybook`)
