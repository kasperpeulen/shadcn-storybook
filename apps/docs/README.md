# shadcn-storybook docs

An **unofficial prototype**. It is not the shadcn/ui site and is not affiliated with shadcn or Vercel.

It is a statically generated copy of the [shadcn/ui component docs](https://ui.shadcn.com/docs/components) whose content comes from a Storybook, through Storybook's Node SDK (`storybook/internal/tools`). The pages, the snippets and the list of components are Storybook data. The only live Storybook parts on a page are the preview iframes, which show real stories from the built Storybook.

The docs shell (layout, sidebar, table of contents, MDX components, code blocks, CSS) is a fork of `apps/v4` of [shadcn-ui/ui](https://github.com/shadcn-ui/ui), MIT licensed. See [LICENSE.md](./LICENSE.md).

## Run it

```bash
# 1. Build the Storybook that the site reads and embeds.
pnpm --filter @shadcn-storybook/ui build-storybook

# 2. Build the static site into apps/docs/out (this also copies the built Storybook to out/storybook).
pnpm --filter @shadcn-storybook/docs build

# 3. Serve the site and the Storybook together on http://localhost:4000.
pnpm --filter @shadcn-storybook/docs start
```

`pnpm --filter @shadcn-storybook/docs dev` runs the Next.js dev server instead. It loads the Storybook data once when it starts, so restart it to see a change in the Storybook.

`STORYBOOK_DIR` points the site at another Storybook project, by default `../../packages/ui`. That project has to follow the conventions of this one: MDX that starts with `# Title` and a paragraph, no doc blocks other than `Canvas` and `Meta`, and the embed mode of `packages/ui/.storybook`.

## How it works

```
Storybook project (packages/ui)
  │  createTools({ cwd, mode: "local" }) → docs.list, docs.show      lib/storybook.ts
  ▼
components, stories, snippets, MDX source
  │  one page per MDX file, title and description lifted from it    lib/source.ts
  ▼
fumadocs page tree (sidebar, search, previous and next)
  │  the MDX is compiled with shadcn's pipeline and MDX components  lib/mdx.ts
  ▼
static HTML, with <Canvas of={...} /> rendered as shadcn's preview
block around an iframe onto /storybook/iframe.html                  components/story-preview.tsx
```

- **`lib/storybook.ts`** is the only place that talks to Storybook.
- **`lib/mdx.ts`** maps Storybook MDX onto MDX the site can render: imports are dropped, `<Meta>` renders nothing, and `<Canvas of={ButtonStories.Demo} />` becomes a preview block for that story. Every other component in the MDX (`CodeTabs`, `Steps`, `ComponentSource`, ...) is one of shadcn's own MDX components from `mdx-components.tsx`.
- **`packages/ui/.storybook/embed.tsx`** is the Storybook side of a preview. It renders every story in shadcn's preview box, in Storybook itself too, because many demos only have a size inside it. With `&embed` in the iframe URL the story also follows the page's design tokens, light or dark mode and breakpoints. The data attributes of the iframe element are its inputs (`data-story`, `data-width`, `data-align`, `data-preview-class-name`, ...). This needs the Storybook on the same origin as the site, which is why the build copies it to `/storybook`. It also imports the site's `app/theme.css`, so the Storybook project cannot be built without this folder.
- **`lib/story-frames.ts`** is the site side: the pool of iframes. A preview (`components/story-frame.tsx`) reserves the height of its box, takes an iframe from the pool when it comes within one viewport of the screen, and gives it back when its page goes away. The next page shows its stories in the same iframes by changing `data-story`, so Storybook switches story without loading again. An iframe in the pool can also be prepared: asked to render a story before the preview that will show it exists. That happens for the first two previews of a page when a reader points at a link to it (`components/story-preloader.tsx`), and again when the page renders, where the navigation waits for it (at most 500ms). So a page appears with the stories at its top in place. Two spare iframes are loaded in the background for this. Moving an iframe without reloading it needs `Element.moveBefore`; a browser without it loads a new iframe per preview.

What was forked and what is new:

| | Files |
| --- | --- |
| Copied unchanged | `app/typeset.css`, `registry/new-york-v4/**`, `hooks/**`, `lib/highlight-code.ts`, `lib/docs-sidebar-scroll.ts`, `components/{callout,code-*,copy-button,docs-toc,icons,mode-switcher,theme-provider}.tsx` |
| Copied and trimmed | `app/**` layouts and docs page, `app/globals.css`, `mdx-components.tsx`, `components/{site-header,site-footer,main-nav,mobile-nav,docs-sidebar,command-menu,docs-copy-page,github-link,component-preview-tabs,component-source,components-list}.tsx`, `lib/{config,fonts,page-tree}.ts` |
| New | `lib/{storybook,source,mdx,story-code}.ts`, `lib/story-frames.ts`, `components/{story-preview,story-frame,story-preloader,prototype-notice}.tsx`, `app/theme.css` (tokens split out of `globals.css`), `app/md`, `app/api/search`, `scripts/**` |

## Screenshots

`pnpm --filter @shadcn-storybook/docs screenshots [route ...]` captures every given route on this site (it must be running on port 4000) and on ui.shadcn.com, in light and dark at 1440px wide, and writes `<page>-<theme>-{ours,theirs,compare}.png` to `.screenshots/` (not committed). Without arguments it captures the components index and the Button page. Set `CHROMIUM_PATH` to use an installed Chromium instead of Playwright's.

## Remaining visual differences

Checked on `/docs/components` and `/docs/components/base/button`, light and dark, at 1440px. On the Button page the content column below the page header differs from the original in 0.23% of its pixels in light mode and 0.27% in dark mode, once the 62px offset of difference 5 is taken out. The first preview box is identical. What differs is listed under 9, 10 and 13.

Deliberate, because this is not the official site:

1. The header has one nav item ("Components") instead of eight, and no "New" button.
2. The sidebar's "Sections" group has one entry instead of ten. As a side effect the sidebar does not need to scroll to the active item on most pages, so its scroll position differs.
3. The Vercel "Deploy" card is replaced by an "Unofficial prototype" card. It is shorter, so the table of contents above it shows more entries before it fades.
4. The footer with the notice is visible on docs pages. The original hides its footer there.
5. No "Base UI / React Aria / Radix UI" switcher under the page header. Everything below it sits 62px higher.
6. "Copy Page" only offers "View as Markdown". The "Open in v0 / ChatGPT / Claude / Scira" entries need a public URL.
7. The GitHub button links to this repository and shows no star count. The header has a "Storybook" link to the published Storybook.
8. The components index has no "Copy Page" button.

Caused by the Storybook data:

9. The code under a preview is Storybook's snippet (`const ButtonDemo = () => (...)`), where the original shows the demo file (`export function ButtonDemo() { return (...) }`). The imports above it match. This is visible in the third line of each "View Code" teaser.
10. A snippet has no module-level code. A demo that starts with `"use client"`, or that uses constants or helpers declared next to the story, shows less code than the original.
11. "Copy Page" copies the SDK's markdown for the component (props, stories, docs). The original copies the page's MDX.
12. The components index has no "New Components" section and no blue "new" dots, because Storybook has no such flag. It also has no "registry directory" link.

Caused by the iframes:

13. RTL previews have no language selector bar above them. The language is React state in the demo, and it would have to cross the iframe boundary.
14. Overlays (dialog, sheet, dropdown) stay inside the preview box, as decided. A dialog that is taller than the box is cut off.
15. A preview with `previewClassName="h-auto"` (about 75 of them) gets its height when its story has rendered. Previews are given their iframe one viewport ahead, so this happens below the screen, except for an `h-auto` preview at the top of a page.
16. The vertical scrollbar of a preview with overflowing content is outside the visible box. Scrolling still works.

Not compared against the original: pages other than those two.

## SDK gaps

What this use case needed from the SDK and did not get. Each entry has the workaround used here and what Storybook would need to expose to remove it.

| # | Gap | Workaround | What Storybook would need |
| --- | --- | --- | --- |
| 1 | `docs.show` returns raw MDX source. `of={ButtonStories.Demo}` is an import reference, not a story. | `lib/mdx.ts` reads the `import * as` statements, resolves the module against the MDX path and the component's `path`, and rebuilds the story id with `toId` and `storyNameFromExport` from `storybook/internal/csf`. | Resolved references next to the content, such as `{ of: "ButtonStories.Demo", storyId }` per block, or an MDX AST with ids filled in. |
| 2 | Stories in the manifest have no `exportName`. The `name` cannot be used to find one, because a story can set its own name (`ButtonDemo` is named "Demo"). | The id is derived from the export name, as above. | `exportName` on every story, as `index.json` already has. |
| 3 | MDX can import any module of its project (`@tabler/icons-react`, `lucide-react`). Without the project's bundler those imports cannot be resolved. | Imports of stories and doc blocks are dropped. For any other import the site provides the modules it knows about (`MODULES` in `lib/mdx.ts`, the two icon packages) and fails the build for others. | A compiled form of the MDX, or at least the list of imports per doc so a site can check them up front. |
| 4 | There is no contract for which doc blocks a headless renderer must support. Only `<Canvas>` and `<Meta>` are handled here. `<Controls>`, `<ArgTypes>`, `<Source>`, `<Stories>` and others fail the build. | None. | A documented block-to-data mapping, so a site can render each block from SDK data. |
| 5 | A component has one combined `import` string for all its stories, and it only covers components rendered in JSX. Helpers and hooks are missing (`buttonVariants`, `useTranslation`). It is also re-printed in a different style than the source. | `lib/story-code.ts` reads the import statements from the stories file, keeps the ones a snippet uses and formats them with Prettier. | `imports` per story, complete and as written. |
| 6 | A snippet is only the story function. Module-level code that it depends on (data arrays, helper components, `"use client"`) is not part of it. | None, see difference 10. | The dependencies of a story within its file, or a "full example" snippet. |
| 7 | The manifest has the path of a component's file, as an absolute path on the build machine, and not its source. Components without stories are not in it at all (Sidebar). | `components/component-source.tsx` reads `reactComponentMeta.filePath` from disk. The Sidebar page shows no source. | A project-relative path, and optionally the source. |
| 8 | `docs.list` has no paths and no content, so finding the pages takes one `docs.show` per component. | `docs.list`, then all `docs.show` calls in parallel. | A flag on `docs.list` to include docs entries, or a bulk `docs.show`. |
| 9 | `docs.list` is flat. There is no hierarchy or order, and titles are only on docs entries. | Pages are sorted by title, in one folder. The slug comes from the MDX file name. | The index tree (title path and sort order) in the manifest. |
| 10 | Title and description are not data. | Convention: the MDX starts with `# Title` and one paragraph, and `lib/storybook.ts` lifts them with a regex. | Frontmatter in MDX docs, or `title` and `description` fields from the first heading and paragraph. The current `summary` is a truncated flattening of the whole page. |
| 11 | `stories.preview` needs a dev server, so there is no URL for a story in a built Storybook. | The site builds `/storybook/iframe.html?id=…&viewMode=story` itself. | A preview URL relative to a given base, in local mode. |
| 12 | There is no embed mode for a story iframe. Standalone, a story has Storybook's own layout, an opaque background, its own theme, a fixed size, and breakpoints that look at the iframe instead of the page. And showing another story means loading another iframe. | `.storybook/embed.tsx` and `embed.css` (about 130 lines): a decorator that renders shadcn's preview box, the page's tokens, a `MutationObserver` on the parent's `<html class>` for dark mode, the iframe's height set from inside, an iframe as wide as the page so media queries match, and a `MutationObserver` on the iframe element's data attributes that emits `setCurrentStory` on Storybook's channel, with the document hidden until the story's render phase is over (`storyRendered` itself comes 100ms later). All of it needs the same origin. | An official embed runtime for stories (theme and globals from the host, auto height, transparent background, switching story from the host), ideally one that also works cross-origin, or a way to render stories inline. |
| 13 | Props of a preview (`previewClassName`, `align`, ...) are Tailwind classes authored in the MDX. They have to reach the story's wrapper, and the site's CSS has to contain them. | They are data attributes on the iframe element, and `globals.css` has an `@source` on the Storybook's MDX files. | Nothing in the SDK. It follows from 12. |
| 14 | The SDK has no cache between processes. A static site generator renders in several workers, and each one starts the SDK and pays for `docs.list` again. | None. Every Next.js worker loads the data once. | A persisted manifest that `createTools` reuses, or a documented way to read the manifests of a built Storybook without starting anything. |
| 15 | There is nothing to subscribe to. | The dev server loads the data once and has to be restarted to see a change. | A watch mode or change events in local mode. |
