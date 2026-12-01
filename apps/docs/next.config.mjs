import path from "node:path"

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fully static: `next build` writes the site to `out/`.
  output: "export",
  devIndicators: false,
  images: { unoptimized: true },
  // The Storybook SDK spawns Storybook itself; it must not be bundled.
  serverExternalPackages: ["storybook"],
  turbopack: {
    root: path.resolve(import.meta.dirname, "../.."),
  },
}

export default nextConfig
