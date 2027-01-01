"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"

const lastSearch = new Map<string, string>()

/** Lets Back return to a list with the same filter and search. Called by the lists. */
export function rememberList(path: string, search: string) {
  lastSearch.set(path, search)
}

export function BackLink({ href }: { href: string }) {
  return (
    <Link href={href + (lastSearch.get(href) ?? "")} transitionTypes={["nav-back"]} aria-label="Back" className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-accent">
      <ArrowLeft className="size-5" />
    </Link>
  )
}
