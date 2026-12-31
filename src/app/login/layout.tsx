import { appMetadata, appViewport } from "@/lib/fit/app-metadata"

export const metadata = appMetadata
export const viewport = appViewport

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
