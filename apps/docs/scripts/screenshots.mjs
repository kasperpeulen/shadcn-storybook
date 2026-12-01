// Side-by-side screenshots of this site and the live shadcn/ui docs.
//
//   pnpm --filter @shadcn-storybook/docs screenshots [route ...]
//
// Expects the built site to be served on OURS (default http://localhost:4000).
// Writes <name>-<theme>-{ours,theirs,compare}.png to .screenshots/.
// ONLY=ours or ONLY=theirs recaptures one side and reuses the other.
import { mkdir, readFile } from "node:fs/promises"
import path from "node:path"
import { chromium } from "playwright"

const OURS = process.env.OURS ?? "http://localhost:4000"
const THEIRS = process.env.THEIRS ?? "https://ui.shadcn.com"
const OUT = path.resolve(import.meta.dirname, "../.screenshots")
const VIEWPORT = { width: 1440, height: 900 }

const routes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["/docs/components", "/docs/components/base/button"]

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
})

async function capture(origin, route, theme, file) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    colorScheme: theme,
    reducedMotion: "reduce",
  })
  const page = await context.newPage()
  await page.goto(origin + route, { waitUntil: "networkidle" })
  // Scroll through the page so lazy iframes load, then wait for every
  // Storybook iframe to have rendered its story.
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += VIEWPORT.height / 2) {
    await page.evaluate((y) => window.scrollTo(0, y), y)
    await page.waitForTimeout(100)
  }
  for (const frame of page.frames().filter((f) => f !== page.mainFrame())) {
    await frame
      .waitForSelector("#storybook-root > *", { timeout: 15000 })
      .catch(() => {})
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(500)
  await page.screenshot({ path: file, fullPage: true })
  await context.close()
}

async function compare(ours, theirs, file) {
  const toDataUrl = async (f) =>
    `data:image/png;base64,${(await readFile(f)).toString("base64")}`
  const page = await browser.newPage({ viewport: { width: 2 * 1440 + 48, height: 900 } })
  await page.setContent(`
    <body style="margin:0;padding:16px;background:#888;font:600 20px system-ui;color:#fff">
      <div style="display:flex;gap:16px;align-items:flex-start">
        <div><div style="padding:0 0 8px">shadcn-storybook (this site)</div><img width="1440" src="${await toDataUrl(ours)}"></div>
        <div><div style="padding:0 0 8px">ui.shadcn.com (original)</div><img width="1440" src="${await toDataUrl(theirs)}"></div>
      </div>
    </body>`)
  await page.screenshot({ path: file, fullPage: true })
  await page.close()
}

const only = process.env.ONLY // "ours" | "theirs"
for (const route of routes) {
  const name = route.replace(/^\/docs\//, "").replaceAll("/", "-")
  for (const theme of ["light", "dark"]) {
    const ours = path.join(OUT, `${name}-${theme}-ours.png`)
    const theirs = path.join(OUT, `${name}-${theme}-theirs.png`)
    if (only !== "theirs") await capture(OURS, route, theme, ours)
    if (only !== "ours") await capture(THEIRS, route, theme, theirs)
    await compare(ours, theirs, path.join(OUT, `${name}-${theme}-compare.png`))
    console.log(`captured ${route} (${theme})`)
  }
}

await browser.close()
