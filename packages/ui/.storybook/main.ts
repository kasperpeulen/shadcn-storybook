import { defineMain } from "@storybook/react-vite/node"
import remarkGfm from "remark-gfm"

export default defineMain({
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(ts|tsx)"],
  addons: [
    {
      name: "@storybook/addon-docs",
      // The pages use GitHub-flavored Markdown (tables), which MDX leaves out by default.
      options: {
        mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } },
      },
    },
  ],
  framework: "@storybook/react-vite",
  // Images that stories and pages refer to by absolute path.
  staticDirs: ["../public"],
})
