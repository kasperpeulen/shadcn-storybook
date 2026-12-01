import { redirect } from "next/navigation"

// shadcn's home page is a marketing page. This site only has the docs.
export default function Home() {
  redirect("/docs/components")
}
