import type * as React from "react"
import addonDocs from "@storybook/addon-docs"
import { definePreview } from "@storybook/react-vite"
import { Toaster as SonnerToaster } from "sonner"

import "../src/index.css"

import { Toaster } from "../src/components/ui/toast"
import { docsComponents } from "./docs-components"
import { EmbedPreview, isEmbedded } from "./embed"

export default definePreview({
  addons: [addonDocs()],
  decorators: [
    // Stories that show a toast need the toasters an app mounts once in its root layout.
    (Story) => (
      <>
        <Story />
        <Toaster />
        <SonnerToaster position="top-center" />
      </>
    ),
    // Embedded in a docs page, the page's preview box is the layout.
    ...(isEmbedded
      ? [
          (Story: React.ComponentType) => (
            <EmbedPreview>
              <Story />
            </EmbedPreview>
          ),
        ]
      : []),
  ],
  parameters: {
    layout: isEmbedded ? "fullscreen" : "centered",
    // Storybook's types do not know `components`, the MDX components of its docs pages.
    docs: { components: docsComponents } as object,
  },
})
