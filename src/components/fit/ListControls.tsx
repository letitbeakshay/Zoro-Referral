"use client"

import * as React from "react"
import Link, { useLinkStatus } from "next/link"
import { useRouter } from "next/navigation"
import { Loader2, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { rememberList } from "./BackLink"

function ChipPending() {
  const { pending } = useLinkStatus()
  return <span aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-full bg-current transition-opacity", pending ? "opacity-15" : "opacity-0")} />
}

/** Search and filters for a list. Typing searches everyone; a filter then narrows that search. */
export function ListControls({ basePath, filters, counts, current, query, placeholder }: {
  basePath: string
  filters: Record<string, string>
  counts: Record<string, number>
  current: string
  query: string
  placeholder: string
}) {
  const router = useRouter()
  const [value, setValue] = React.useState(query)
  const [pending, startTransition] = React.useTransition()
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const chips = React.useRef<HTMLElement>(null)

  // Follow the address when something else changed it, such as tapping the tab again.
  const [sent, setSent] = React.useState(query)
  const [seen, setSeen] = React.useState(query)
  if (query !== seen) {
    setSeen(query)
    if (query !== sent) {
      setSent(query)
      setValue(query)
    }
  }

  function href(show: string, text: string) {
    const params = new URLSearchParams({ ...(show === "all" ? {} : { show }), ...(text.trim() ? { q: text.trim() } : {}) })
    return params.size ? `${basePath}?${params}` : basePath
  }

  function search(text: string) {
    clearTimeout(timer.current)
    setSent(text.trim())
    startTransition(() => router.replace(href("all", text), { scroll: false }))
  }

  React.useEffect(() => () => clearTimeout(timer.current), [])

  React.useEffect(() => {
    rememberList(basePath, href(current, query).slice(basePath.length))
    const nav = chips.current
    const active = nav?.querySelector<HTMLElement>("[aria-current=page]")
    if (nav && active) nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2 })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- href only depends on basePath
  }, [basePath, current, query])

  return (
    <>
      <form
        role="search"
        className="relative"
        onSubmit={(event) => {
          event.preventDefault()
          search(value)
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // puts the keyboard away
        }}
      >
        {pending ? (
          <Loader2 className="absolute top-3.5 left-4 size-5 animate-spin text-muted-foreground" />
        ) : (
          <Search className="absolute top-3.5 left-4 size-5 text-muted-foreground" />
        )}
        <input
          type="search"
          value={value}
          aria-label={placeholder}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="search"
          onChange={(event) => {
            const next = event.target.value
            setValue(next)
            clearTimeout(timer.current)
            timer.current = setTimeout(() => search(next), 300)
          }}
          className="h-12 w-full rounded-full border border-transparent bg-muted pr-4 pl-12 text-base outline-none placeholder:text-muted-foreground focus:border-foreground focus:bg-background"
        />
      </form>
      <nav ref={chips} aria-label="Filter" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {Object.entries(filters).map(([key, label]) => {
          const active = key === current
          return (
            <Link
              key={key}
              href={href(key, value)}
              replace
              scroll={false}
              prefetch={false}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                // A search still waiting to start would put the old filter back.
                clearTimeout(timer.current)
                setSent(value.trim())
              }}
              className={cn(
                "relative inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition",
                active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent"
              )}
            >
              <ChipPending />
              {label}
              <span className={cn("tabular-nums", active ? "text-white/65" : "text-muted-foreground")}>{counts[key]}</span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
