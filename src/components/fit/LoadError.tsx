import { buttonStyles } from "./ui"

/** Shown when a page fails to load, in place of the browser's blank error. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-xl font-semibold tracking-tight">This page didn&apos;t load</p>
      <p className="text-muted-foreground">Your data is safe. Wait a moment, then try again.</p>
      <button type="button" onClick={onRetry} className={`${buttonStyles.primary} mt-2`}>Try again</button>
    </div>
  )
}
