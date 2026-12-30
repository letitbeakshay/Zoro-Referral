"use client"
// Adapted from beUI (MIT, see THIRD_PARTY_NOTICES.md): beui.dev/components/motion/number/animated

import * as React from "react"
import { formatMoney, shortMoney } from "@/lib/fit/money"

const FORMATS = {
  count: (n: number) => Math.round(n).toLocaleString("en-IN"),
  money: (n: number) => formatMoney(Math.round(n)),
  shortMoney: (n: number) => shortMoney(Math.round(n)),
}

const DURATION = 800

/** The value each number last showed, kept while the app is open. */
const lastShown = new Map<string, number>()

/**
 * Counts from the value last seen to the new one, so a change is noticed. The
 * first time, it simply shows the value: nobody waits to read it.
 */
export function AnimatedNumber({ id, value, format = "count" }: {
  id: string
  value: number
  format?: keyof typeof FORMATS
}) {
  const [display, setDisplay] = React.useState(() => lastShown.get(id) ?? value)

  React.useEffect(() => {
    const from = lastShown.get(id) ?? value
    lastShown.set(id, value)
    const still = from === value || matchMedia("(prefers-reduced-motion: reduce)").matches
    const start = performance.now()
    // A plain frame loop: the animation library would add 20 KB to every screen.
    let frame = requestAnimationFrame(function tick(now) {
      const progress = still ? 1 : Math.min(Math.max(now - start, 0) / DURATION, 1)
      setDisplay(progress === 1 ? value : from + (value - from) * (1 - Math.pow(2, -10 * progress)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [id, value])

  // Exact once it settles, so paise are never rounded away.
  if (display === value && format === "money") return <span className="tabular-nums">{formatMoney(value)}</span>
  return <span className="tabular-nums">{FORMATS[format](display)}</span>
}
