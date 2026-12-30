"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Search } from "lucide-react"

export function SearchBox({ basePath, show, query, placeholder }: {
  basePath: string
  show: string
  query: string
  placeholder: string
}) {
  const router = useRouter()
  const [value, setValue] = React.useState(query)
  const [pending, startTransition] = React.useTransition()
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(() => () => clearTimeout(timer.current), [])

  function search(next: string) {
    clearTimeout(timer.current)
    const params = new URLSearchParams({ show, ...(next.trim() ? { q: next.trim() } : {}) })
    startTransition(() => router.replace(`${basePath}?${params}`, { scroll: false }))
  }

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault()
        search(value)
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
        onChange={(event) => {
          const next = event.target.value
          setValue(next)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => search(next), 300)
        }}
        className="h-12 w-full rounded-full border border-transparent bg-muted pr-4 pl-12 text-base outline-none placeholder:text-muted-foreground focus:border-foreground focus:bg-background"
      />
    </form>
  )
}
