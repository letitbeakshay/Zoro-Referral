"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

const AWAY_MS = 5 * 60_000

/** The home-screen app has no reload button, so reopening it after a while loads the latest numbers. */
export function RefreshOnReturn() {
  const router = useRouter()
  React.useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) router.refresh()
    }
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [router])
  return null
}
