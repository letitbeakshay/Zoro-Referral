"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { rememberList } from "./BackLink"

export const PAGE_SIZE = 50

type View = { show: string; text: string; limit: number }

/**
 * The filter, search and length of a list. Changes show at once; the address
 * follows shortly after, so Back and shared links still open the same view.
 */
export function useListView(basePath: string, filters: Record<string, string>) {
  const params = useSearchParams()
  const address = params.toString()
  const [view, setView] = React.useState<View>(read)
  const [seen, setSeen] = React.useState(address)
  // Addresses written below that the router has not reported back yet.
  const [written, setWritten] = React.useState<string[]>([])

  function read(): View {
    const show = params.get("show") ?? "all"
    return {
      show: Object.hasOwn(filters, show) ? show : "all",
      text: params.get("q") ?? "",
      limit: Math.min(Math.max(Number(params.get("limit")) || PAGE_SIZE, PAGE_SIZE), 1000),
    }
  }

  if (address !== seen) {
    setSeen(address)
    const own = written.indexOf(address)
    setWritten(written.slice(own + 1))
    // Something else changed it, such as tapping the tab again.
    if (own === -1) setView(read())
  }

  const wanted = toQuery(view)
  React.useEffect(() => {
    const kept = new URLSearchParams(wanted)
    kept.delete("limit")
    rememberList(basePath, kept.size ? `?${kept}` : "")

    function write() {
      stop()
      if (new URLSearchParams(window.location.search).toString() === wanted) return
      setWritten((list) => [...list, wanted])
      window.history.replaceState(null, "", wanted ? `${basePath}?${wanted}` : basePath)
    }
    // Written before a tap on a link is handled: doing it later would cancel the page being opened.
    function beforeTap(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("a")) write()
    }
    function stop() {
      clearTimeout(timer)
      document.removeEventListener("click", beforeTap, true)
    }
    // Safari refuses more than 100 address changes in 30 seconds.
    const timer = setTimeout(write, 400)
    document.addEventListener("click", beforeTap, true)
    return stop
  }, [basePath, wanted])

  return {
    ...view,
    href: (show: string) => {
      const query = toQuery({ ...view, show, limit: PAGE_SIZE })
      return query ? `${basePath}?${query}` : basePath
    },
    /** Searching looks at everyone; a filter then narrows that search. */
    search: (text: string) => setView({ show: "all", text, limit: PAGE_SIZE }),
    filter: (show: string) => setView({ ...view, show, limit: PAGE_SIZE }),
    more: () => setView({ ...view, limit: view.limit + PAGE_SIZE }),
  }
}

function toQuery({ show, text, limit }: View): string {
  const query = text.trim()
  return new URLSearchParams({
    ...(show === "all" ? {} : { show }),
    ...(query ? { q: query } : {}),
    ...(limit > PAGE_SIZE ? { limit: String(limit) } : {}),
  }).toString()
}

/** True once typing has paused, so pages are only loaded ahead for the people being looked at. */
export function useSettled(text: string): boolean {
  const [settled, setSettled] = React.useState(text)
  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 350)
    return () => clearTimeout(timer)
  }, [text])
  return settled === text
}

/** Search box and filter buttons for a list. */
export function ListControls({ view, filters, counts, placeholder }: {
  view: ReturnType<typeof useListView>
  filters: Record<string, string>
  counts: Record<string, number>
  placeholder: string
}) {
  const chips = React.useRef<HTMLElement>(null)

  React.useEffect(() => {
    const nav = chips.current
    const active = nav?.querySelector<HTMLElement>("[aria-current=page]")
    if (nav && active) nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2 })
  }, [view.show])

  return (
    <>
      <form
        role="search"
        className="relative"
        onSubmit={(event) => {
          event.preventDefault()
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur() // puts the keyboard away
        }}
      >
        <Search className="absolute top-3.5 left-4 size-5 text-muted-foreground" />
        <input
          type="search"
          value={view.text}
          aria-label={placeholder}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="search"
          onChange={(event) => view.search(event.target.value)}
          className="h-12 w-full rounded-full border border-transparent bg-muted pr-4 pl-12 text-base outline-none placeholder:text-muted-foreground focus:border-foreground focus:bg-background"
        />
      </form>
      <nav ref={chips} aria-label="Filter" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {Object.entries(filters).map(([key, label]) => {
          const active = key === view.show
          return (
            <a
              key={key}
              href={view.href(key)}
              aria-current={active ? "page" : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return
                event.preventDefault()
                view.filter(key)
              }}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition",
                active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent"
              )}
            >
              {label}
              <span className={cn("tabular-nums", active ? "text-white/65" : "text-muted-foreground")}>{counts[key]}</span>
            </a>
          )
        })}
      </nav>
    </>
  )
}
