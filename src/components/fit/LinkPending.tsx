"use client"

import { useLinkStatus } from "next/link"

/** Shades the tapped row if its page takes a moment. Place inside a <Link> with `relative`. */
export function LinkPending() {
  const { pending } = useLinkStatus()
  return <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-2xl bg-black/5 transition-opacity delay-100 ${pending ? "opacity-100" : "opacity-0"}`} />
}
