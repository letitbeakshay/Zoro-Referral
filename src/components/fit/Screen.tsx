import { ViewTransition } from "react"

const DIRECTION = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }

/** Wraps a page so opening something slides forward and Back slides back. */
export function Screen({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <ViewTransition enter={DIRECTION} exit={DIRECTION} default="none">
      <div className={className}>{children}</div>
    </ViewTransition>
  )
}
