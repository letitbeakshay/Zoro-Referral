import { ViewTransition } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { LinkPending } from "./LinkPending"
import type { Tone } from "@/lib/fit/dates"

const TONES: Record<Tone, string> = {
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  plain: "bg-black/5 text-muted-foreground",
}

export const buttonStyles = {
  primary:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-medium text-primary-foreground transition active:scale-[0.98] hover:bg-primary/85 disabled:opacity-50",
  soft:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-muted px-5 text-[15px] font-medium text-foreground transition active:scale-[0.98] hover:bg-accent disabled:opacity-50",
}

export function Pill({ tone = "plain", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  )
}

export function Avatar({ name, src, size = "md" }: { name: string; src?: string | null; size?: "md" | "lg" }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#1b1b1e] font-medium text-white",
        size === "lg" ? "size-16 text-xl" : "size-11 text-sm"
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small private photo */}
      {src ? <img src={src} alt="" loading="lazy" className="size-full object-cover" /> : initials}
    </span>
  )
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <header className="flex min-h-11 items-center gap-3">
      {back && (
        <Link href={back} transitionTypes={["nav-back"]} aria-label="Back" className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-accent">
          <ArrowLeft className="size-5" />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">{title}</h1>
      {action}
    </header>
  )
}

export function PersonRow({ href, name, photo, detail, pill, action, morph }: {
  href: string
  name: string
  photo?: string | null
  detail: string
  pill: { label: string; tone: Tone }
  action?: React.ReactNode
  /** Names the photo so it glides into the same name on the next page. Must be unique on the page. */
  morph?: string
}) {
  const avatar = <Avatar name={name} src={photo} />
  return (
    <li className="flex items-center rounded-2xl bg-muted transition hover:bg-accent has-[a:first-child:active]:scale-[0.99]">
      <Link href={href} transitionTypes={["nav-forward"]} className="relative flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3">
        <LinkPending />
        {morph ? <ViewTransition name={morph} share="morph" default="none">{avatar}</ViewTransition> : avatar}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
            <Pill tone={pill.tone}>{pill.label}</Pill>
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">{detail}</span>
        </span>
      </Link>
      {action && <span className="pr-3">{action}</span>}
    </li>
  )
}

export function Section({ title, href, linkLabel = "See all", children }: {
  title: string
  href?: string
  linkLabel?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="-mr-2 inline-flex h-11 items-center gap-0.5 px-2 text-sm text-muted-foreground hover:text-foreground">
            {linkLabel} <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-border px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

export function FilterChips({ basePath, filters, counts, current, query }: {
  basePath: string
  filters: Record<string, string>
  counts: Record<string, number>
  current: string
  query: string
}) {
  return (
    <nav aria-label="Filter" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
      {Object.entries(filters).map(([key, label]) => {
        const params = new URLSearchParams({ show: key, ...(query ? { q: query } : {}) })
        const active = key === current
        return (
          <Link
            key={key}
            href={`${basePath}?${params}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition",
              active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent"
            )}
          >
            {label}
            <span className={cn("tabular-nums", active ? "text-white/65" : "text-muted-foreground")}>{counts[key]}</span>
          </Link>
        )
      })}
    </nav>
  )
}

// Form fields ----------------------------------------------------------------

const control =
  "w-full rounded-2xl border border-transparent bg-muted px-4 text-base outline-none transition placeholder:text-muted-foreground/80 focus:border-foreground focus:bg-background aria-invalid:border-bad"

export function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium">
        {label} {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
      </span>
      <input {...props} className={cn(control, "h-12 min-w-0 appearance-none")} />
    </label>
  )
}

export function TextArea({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<"textarea">) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">
        {label} {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
      </span>
      <textarea rows={3} {...props} className={cn(control, "py-3")} />
    </label>
  )
}

export function Choice({ label, name, options, defaultValue }: {
  label: string
  name: string
  options: Record<string, string>
  defaultValue?: string
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(options).map(([value, text]) => (
          <label key={value} className="cursor-pointer">
            <input type="radio" name={name} value={value} defaultChecked={value === defaultValue} className="peer sr-only" />
            <span className="inline-flex h-11 items-center rounded-full bg-muted px-4 text-sm font-medium transition peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
              {text}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
