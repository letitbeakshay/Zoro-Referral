/**
 * Wraps a page. There is deliberately no animation between pages: the browser
 * ignores taps while one runs, and the next page has to wait for it to end.
 */
export function Screen({ className, children }: { className: string; children: React.ReactNode }) {
  return <div className={className}>{children}</div>
}
