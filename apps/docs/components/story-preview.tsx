import * as React from "react"

import { getStoryCode } from "@/lib/story-code"
import { getStory, STORYBOOK_URL } from "@/lib/storybook"
import { ComponentPreviewTabs } from "@/components/component-preview-tabs"
import { SourceCode } from "@/components/component-source"
import { StoryFrame, type StoryFrameProps } from "@/components/story-frame"

// The site's rendering of Storybook's <Canvas of={...} />: shadcn's preview
// block, with the story running in an iframe onto the built Storybook and the
// story's snippet as the code. The extra props are those of shadcn's
// <ComponentPreview>.
export async function StoryPreview({
  storyId,
  hideCode = false,
  ...preview
}: {
  storyId: string
  hideCode?: boolean
} & Omit<StoryFrameProps, "src" | "story" | "title">) {
  const { story, component } = await getStory(storyId)
  const code = hideCode ? "" : await getStoryCode(component, story)

  return (
    <ComponentPreviewTabs
      className={preview.className}
      hideCode={hideCode}
      component={
        <StoryFrame
          src={`${STORYBOOK_URL}/iframe.html?id=${story.id}&viewMode=story&embed`}
          story={story.id}
          title={`${component.name}: ${story.name}`}
          {...preview}
        />
      }
      source={<SourceCode code={code} collapsible={false} />}
      sourcePreview={<SourceCode code={code} collapsible={false} maxLines={3} />}
    />
  )
}
