"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/ui/toast"

const AWAY_MS = 5 * 60_000
const STUCK_MS = 6_000

/** The link a plain click opens inside the app, if any. */
function appLink(event: MouseEvent): HTMLAnchorElement | null {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const link = event.target instanceof Element ? event.target.closest("a") : null
  return link && !link.target && link.origin === location.origin && link.href !== location.href ? link : null
}

/**
 * Things a browser's own buttons would otherwise do for the home-screen app.
 * Coming back after a while loads the latest numbers, and a tapped link that
 * never opens, such as one frozen while the phone was asleep, is opened afresh.
 * With no signal it stays on the page, as there is no reload button to recover with.
 */
export function AppGuards() {
  const router = useRouter()
  const { toast } = useToast()

  React.useEffect(() => {
    let hiddenAt = 0
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) router.refresh()
    }
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [router])

  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const onClick = (event: MouseEvent) => {
      const link = appLink(event)
      if (!link) return
      const from = location.href
      const to = link.href
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (location.href === from) location.assign(to)
      }, STUCK_MS)
    }
    document.addEventListener("click", onClick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("click", onClick)
    }
  }, [])

  React.useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (navigator.onLine || !appLink(event)) return
      event.preventDefault()
      event.stopPropagation()
      toast({ type: "error", message: "You're offline. Check your signal and try again." })
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [toast])

  return null
}
