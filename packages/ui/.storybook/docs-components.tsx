import { Source } from "@storybook/addon-docs/blocks"
import { IconInfoCircle } from "@tabler/icons-react"
import { ExternalLinkIcon, InfoIcon } from "lucide-react"
import * as React from "react"

import { Alert, AlertDescription } from "../src/components/ui/alert"
import { Button } from "../src/components/ui/button"
import { Kbd } from "../src/components/ui/kbd"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../src/components/ui/tabs"

// The MDX pages use components of shadcn's docs site without importing them:
// the site provides them. These are the versions for Storybook's own docs
// pages, made with the components of this project.

const sources = import.meta.glob<string>(
  ["../src/components/ui/*.tsx", "!../src/components/ui/*.stories.tsx"],
  { query: "?raw", import: "default" }
)

/** The source of a component, for the manual installation steps. */
function ComponentSource({ name }: { name?: string }) {
  const [code, setCode] = React.useState<string>()

  React.useEffect(() => {
    void sources[`../src/components/ui/${name}.tsx`]?.().then(setCode)
  }, [name])

  return code ? <Source code={code} language="tsx" /> : null
}

export const docsComponents = {
  Button,
  Callout: ({
    icon,
    children,
    className,
  }: {
    icon?: React.ReactNode
    children: React.ReactNode
    className?: string
  }) => (
    <Alert className={className}>
      {icon}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  ),
  CodeTabs: (props: React.ComponentProps<typeof Tabs>) => (
    <Tabs defaultValue="cli" {...props} />
  ),
  ComponentSource,
  ExternalLinkIcon,
  IconInfoCircle,
  Image: (props: React.ComponentProps<"img">) => <img {...props} />,
  InfoIcon,
  Kbd,
  Step: (props: React.ComponentProps<"h3">) => <h3 {...props} />,
  Steps: (props: React.ComponentProps<"div">) => <div {...props} />,
  TabsContent,
  TabsList,
  TabsTrigger,
}
