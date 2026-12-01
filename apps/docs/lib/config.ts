export const siteConfig = {
  name: "shadcn-storybook",
  description:
    "An unofficial prototype that renders the shadcn/ui component docs from Storybook data.",
  links: {
    github: "https://github.com/kasperpeulen/shadcn-storybook",
    // The Storybook that this site is rendered from, published next to it.
    storybook: "/storybook/index.html",
  },
  navItems: [
    {
      href: "/docs/components",
      label: "Components",
    },
  ],
}

export const META_THEME_COLORS = {
  light: "#ffffff",
  dark: "#09090b",
}
