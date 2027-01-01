"use client"

import { LoadError } from "@/components/fit/LoadError"
import { PageHeader } from "@/components/fit/ui"

/** One screen failed; the menu around it still works. */
export default function AdminError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <>
      <PageHeader title="Zoro Fit" />
      <LoadError onRetry={unstable_retry} />
    </>
  )
}
