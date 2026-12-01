import addonDocs from "@storybook/addon-docs"
import { definePreview } from "@storybook/react-vite"
import { Toaster as SonnerToaster } from "sonner"

import "../src/index.css"
import "./shadcn-docs.css"

import { Toaster } from "../src/components/ui/toast"
import { docsComponents } from "./docs-components"
import { PreviewBox } from "./embed"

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
    (Story, { canvasElement }) => (
      <PreviewBox canvasElement={canvasElement}>
        <Story />
      </PreviewBox>
    ),
  ],
  parameters: {
    // The preview box is the layout.
    layout: "fullscreen",
    // Storybook's types do not know `components`, the MDX components of its docs pages.
    docs: { components: docsComponents } as object,
  },
})
