import type { Source } from "@/lib/source"

export type PageTreeNode = Source["pageTree"]["children"][number]
export type PageTreeFolder = Extract<PageTreeNode, { type: "folder" }>
export type PageTreePage = Extract<PageTreeNode, { type: "page" }>

// The pages of a sidebar group. Component pages are nested in a `base` folder
// (shadcn has one per base library; this site only has Base UI).
export function getPagesFromFolder(folder: PageTreeFolder): PageTreePage[] {
  return folder.children.flatMap((child) => {
    if (child.type === "page") return [child]
    if (child.type === "folder") return getPagesFromFolder(child)
    return []
  })
}
