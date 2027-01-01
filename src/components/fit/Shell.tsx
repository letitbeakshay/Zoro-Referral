"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import * as Dialog from "@radix-ui/react-dialog"
import { ChevronRight, Home, LogOut, Plus, Settings, Target, UserPlus, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { AppGuards } from "./AppGuards"
import { StatusStrip } from "./StatusStrip"
import { SignOutButton } from "./SignOutButton"

const LINKS = [
  { label: "Home", href: "/admin/dashboard", icon: Home },
  { label: "Leads", href: "/admin/leads", icon: Target },
  { label: "Members", href: "/admin/members", icon: Users },
  { label: "Profile", href: "/admin/profile", icon: Settings },
]

/** Referrals are opened from Profile, so they keep that tab lit. */
function isActive(pathname: string, href: string) {
  return pathname.startsWith(href) || (href === "/admin/profile" && pathname.startsWith("/admin/referrals"))
}

const ADD_OPTIONS = [
  { label: "New lead", detail: "Someone who asked about joining", href: "/admin/leads/new", icon: Target },
  { label: "New member", detail: "Someone who has joined", href: "/admin/members/new", icon: UserPlus },
]

function AddMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fit-fade fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content aria-describedby={undefined} className="fit-sheet fixed inset-x-0 bottom-0 z-50 rounded-t-[2rem] bg-background p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-96 md:-translate-1/2 md:rounded-[2rem] md:pb-5">
          <Dialog.Title className="mb-4 text-lg font-semibold tracking-tight">Add</Dialog.Title>
          <div className="space-y-2">
            {ADD_OPTIONS.map(({ label, detail, href, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center gap-4 rounded-2xl bg-muted p-4 hover:bg-accent">
                <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground"><Icon className="size-5" /></span>
                <span className="flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-sm text-muted-foreground">{detail}</span>
                </span>
                <ChevronRight className="size-5 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Shell({ gymName, email, newReferrals, children }: {
  gymName: string
  email: string
  newReferrals: number
  children: React.ReactNode
}) {
  const pathname = usePathname()

  const tab = ({ label, href, icon: Icon }: (typeof LINKS)[number]) => {
    const active = isActive(pathname, href)
    return (
      <Link key={href} href={href} prefetch aria-current={active ? "page" : undefined} className={cn("relative flex h-13 flex-1 flex-col items-center justify-center gap-1 rounded-full text-[11px] font-medium transition", active ? "bg-white/15 text-white" : "text-white/65")}>
        <Icon className="size-5" />
        {label}
        {label === "Profile" && newReferrals > 0 && (
          <span className="absolute top-1.5 right-[28%] size-2 rounded-full bg-[#ffb02e]"><span className="sr-only">{newReferrals} new referrals</span></span>
        )}
      </Link>
    )
  }

  return (
    <div data-fit className="min-h-dvh bg-background pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex">
      <AppGuards />
      <StatusStrip />
      <aside className="print:hidden sticky top-[env(safe-area-inset-top)] hidden h-[calc(100dvh-env(safe-area-inset-top))] w-64 shrink-0 flex-col bg-[#0d0d0f] p-4 text-white md:flex">
        <div className="px-3 pt-3 pb-6">
          <p className="text-lg font-semibold tracking-tight">Zoro Fit</p>
          <p className="truncate text-sm text-white/65">{gymName}</p>
        </div>
        <AddMenu>
          <button type="button" className="mb-4 flex h-12 items-center justify-center gap-2 rounded-full bg-white font-medium text-black hover:bg-white/90">
            <Plus className="size-5" /> Add
          </button>
        </AddMenu>
        <nav aria-label="Main" className="space-y-1">
          {LINKS.map(({ label, href, icon: Icon }) => {
            const active = isActive(pathname, href)
            return (
              <Link key={href} href={href} prefetch aria-current={active ? "page" : undefined} className={cn("flex h-12 items-center gap-3 rounded-full px-4 text-[15px] font-medium transition", active ? "bg-white/15" : "text-white/65 hover:bg-white/5 hover:text-white")}>
                <Icon className="size-5" />
                <span className="flex-1">{label}</span>
                {label === "Profile" && newReferrals > 0 && (
                  <span className="rounded-full bg-[#ffb02e] px-2 py-0.5 text-xs font-semibold text-black tabular-nums">{newReferrals}</span>
                )}
              </Link>
            )
          })}
        </nav>
        <div className="mt-auto space-y-1 px-1">
          <p className="truncate px-3 text-xs text-white/55">{email}</p>
          <SignOutButton className="flex h-11 w-full items-center gap-3 rounded-full px-3 text-sm text-white/65 hover:bg-white/5 hover:text-white">
            <LogOut className="size-4" /> Sign out
          </SignOutButton>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-8">{children}</main>

      <nav aria-label="Main" className="print:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-1 rounded-full bg-[#0d0d0f] p-1.5 shadow-[0_12px_32px_rgb(0_0_0/0.3)] md:hidden">
        {LINKS.slice(0, 2).map(tab)}
        <AddMenu>
          <button type="button" aria-label="Add a lead or member" className="flex size-13 shrink-0 items-center justify-center rounded-full bg-white text-black active:scale-95">
            <Plus className="size-6" />
          </button>
        </AddMenu>
        {LINKS.slice(2).map(tab)}
      </nav>
    </div>
  )
}
