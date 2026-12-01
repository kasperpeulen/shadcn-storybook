# shadcn-storybook

An **unofficial prototype**. It is not the shadcn/ui site and is not affiliated with shadcn or Vercel.

It rebuilds the [shadcn/ui component docs](https://ui.shadcn.com/docs/components) as a statically generated site whose content comes from a Storybook. The pages, the list of components, the code under each preview and the previews themselves are Storybook data. Only the preview iframes are live: they show real stories from the built Storybook.

- **Site:** https://shadcn-storybook-lovat.vercel.app/docs/components
- **The Storybook it is rendered from:** https://shadcn-storybook-lovat.vercel.app/storybook/index.html

## Why

Storybook already knows everything a component docs site shows: which components exist, their MDX, their stories with code, their props. It needs that data for AI agents anyway, and exposes it through a Node SDK (`storybook/internal/tools`).

This prototype tests one claim: with that data you can put any frontend on top of Storybook, including one that a design system team would publish, and you do not need Storybook's own UI for it. shadcn's docs are the benchmark because many people know them and consider them good.

It also produces a list of what the SDK is missing for this use case. That list is in [apps/docs/README.md](apps/docs/README.md#sdk-gaps).

## How it works

```
shadcn-ui/ui (their docs: MDX pages + demo files)
  │  scripts/import-shadcn.ts: a demo becomes a story, a <ComponentPreview> becomes a <Canvas>
  ▼
packages/ui (a shadcn project with Storybook: components, stories, MDX)
  │  Storybook's Node SDK: docs.list, docs.show
  ▼
apps/docs (a fork of shadcn's docs shell, rendering that data)
  │  static HTML, with each <Canvas> as shadcn's preview block around an iframe
  ▼
out/ + out/storybook/iframe.html
```

- **[packages/ui](packages/ui)** is a project made with the shadcn CLI (Vite, Base UI, the nova preset) with Storybook 11 added. Every component page of shadcn's docs is an MDX file next to the component, and every demo on that page is a story.
- **[scripts/import-shadcn.ts](scripts/import-shadcn.ts)** generates those stories and MDX files from a checkout of [shadcn-ui/ui](https://github.com/shadcn-ui/ui). The text of a page is kept as it is.
- **[apps/docs](apps/docs)** is the site. `lib/storybook.ts` is the only file that calls the SDK. The previews are iframes onto the built Storybook, and they are reused: going to another page changes the story inside the same iframes, without loading Storybook again. Its [README](apps/docs/README.md) explains the rest, and lists the remaining visual differences with the original.

A page in Storybook looks like this:

```mdx
import { Canvas, Meta } from "@storybook/addon-docs/blocks"

import * as ButtonStories from "./button.stories"

<Meta of={ButtonStories} />

# Button

Displays a button or a component that looks like a button.

<Canvas of={ButtonStories.ButtonDemo} />

## With Icon

Remember to add the `data-icon="inline-start"` or `data-icon="inline-end"` attribute to the icon for the correct spacing.

<Canvas of={ButtonStories.ButtonWithIcon} />
```

## Numbers

| | |
| --- | --- |
| Component pages | 66 of 66 |
| Demos imported as stories | 499 of 499 |
| Stories that render | 499 of 499 |
| Docs pages that also render in Storybook's own UI | 66 of 66 |

Some demos lean on shadcn's own site. The codemod copies the helper files they import next to the components (a language selector for the RTL demos, the chat helpers for the AI demos), and `vite.config.ts` aliases `next/link`, `next/image` and `next/font/google` to small stand-ins. [scripts/import-report.json](scripts/import-report.json) has the count per page.

## Run it

Needs Node 22 and pnpm.

```bash
pnpm install
pnpm build   # builds the Storybook, then the site into apps/docs/out
pnpm start   # http://localhost:4000
```

To check that every story renders something you can see, run `pnpm smoke` after a build. It needs Playwright's Chromium (`pnpm exec playwright install chromium`).

To generate the stories and MDX again from shadcn's repository, with a checkout next to this one:

```bash
git clone --depth 1 https://github.com/shadcn-ui/ui ../shadcn-ui
pnpm import:shadcn ../shadcn-ui/apps/v4
```

## Credits and license

The docs shell in `apps/docs`, the components and demos in `packages/ui`, and the text of every page come from [shadcn-ui/ui](https://github.com/shadcn-ui/ui), which is MIT licensed. Its license is included as [apps/docs/LICENSE.md](apps/docs/LICENSE.md) and [packages/ui/LICENSE.md](packages/ui/LICENSE.md).
