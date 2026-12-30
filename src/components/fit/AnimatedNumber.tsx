"use client"
// Adapted from beUI (MIT, see THIRD_PARTY_NOTICES.md): beui.dev/components/motion/number/animated

import * as React from "react"
import { animate, useReducedMotion } from "framer-motion"
import { formatMoney, shortMoney } from "@/lib/fit/money"

const FORMATS = {
  count: (n: number) => Math.round(n).toLocaleString("en-IN"),
  money: (n: number) => formatMoney(Math.round(n)),
  shortMoney: (n: number) => shortMoney(Math.round(n)),
}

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
  const reduce = useReducedMotion()

  React.useEffect(() => {
    const from = lastShown.get(id) ?? value
    lastShown.set(id, value)
    const controls = animate(from, value, {
      duration: reduce || from === value ? 0 : 0.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setDisplay,
    })
    return () => controls.stop()
  }, [id, value, reduce])

  // Exact once it settles, so paise are never rounded away.
  if (display === value && format === "money") return <span className="tabular-nums">{formatMoney(value)}</span>
  return <span className="tabular-nums">{FORMATS[format](display)}</span>
}
