"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const TABS = [
  { label: "Referrals", href: "/admin/referrals" },
  { label: "Overview", href: "/admin/referrals/overview" },
  { label: "Codes", href: "/admin/referrals/codes" },
  { label: "Settings", href: "/admin/referrals/settings" },
]

export function ReferralTabs() {
  const pathname = usePathname()
  return (
    <nav aria-label="Referrals" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      {TABS.map(({ label, href }) => {
        const active = pathname === href
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("inline-flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
