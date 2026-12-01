import {
  type Translations,
  useTranslation,
} from "@/components/language-selector"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import Image from "next/image"

import preview from "#.storybook/preview"

const meta = preview.meta({
  title: "Components/Aspect Ratio",
  component: AspectRatio,
})

export const AspectRatioDemo = meta.story({
  name: "Demo",
  render: () => (
    <AspectRatio ratio={16 / 9} className="w-full max-w-sm rounded-lg bg-muted">
      <Image
        src="https://avatar.vercel.sh/shadcn1"
        alt="Photo"
        fill
        className="rounded-lg object-cover grayscale dark:brightness-20"
      />
    </AspectRatio>
  ),
})

export const AspectRatioSquare = meta.story({
  name: "Square",
  render: () => (
    <AspectRatio
      ratio={1 / 1}
      className="w-full max-w-[12rem] rounded-lg bg-muted"
    >
      <Image
        src="https://avatar.vercel.sh/shadcn1"
        alt="Photo"
        fill
        className="rounded-lg object-cover grayscale dark:brightness-20"
      />
    </AspectRatio>
  ),
})

export const AspectRatioPortrait = meta.story({
  name: "Portrait",
  render: () => (
    <AspectRatio
      ratio={9 / 16}
      className="w-full max-w-[10rem] rounded-lg bg-muted"
    >
      <Image
        src="https://avatar.vercel.sh/shadcn1"
        alt="Photo"
        fill
        className="rounded-lg object-cover grayscale dark:brightness-20"
      />
    </AspectRatio>
  ),
})

export const AspectRatioRtl = meta.story({
  name: "Rtl",
  render: () => {
    const translations: Translations = {
      en: {
        dir: "ltr",
        values: {
          caption: "Beautiful landscape",
        },
      },
      ar: {
        dir: "rtl",
        values: {
          caption: "منظر طبيعي جميل",
        },
      },
      he: {
        dir: "rtl",
        values: {
          caption: "נוף יפה",
        },
      },
    }

    const { dir, t } = useTranslation(translations, "ar")

    return (
      <figure className="w-full max-w-sm" dir={dir}>
        <AspectRatio ratio={16 / 9} className="rounded-lg bg-muted">
          <Image
            src="https://avatar.vercel.sh/shadcn1"
            alt="Photo"
            fill
            className="rounded-lg object-cover grayscale dark:brightness-20"
          />
        </AspectRatio>
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {t.caption}
        </figcaption>
      </figure>
    )
  },
})
