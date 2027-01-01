"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import type { GymPlan } from "@/lib/fit/data"
import { DURATIONS } from "@/lib/fit/options"
import { Field } from "./ui"

export function PlanFields({ plan }: { plan?: GymPlan }) {
  const [days, setDays] = React.useState(String(plan?.days ?? 30))
  return (
    <>
      <Field label="Plan name" name="name" defaultValue={plan?.name} placeholder="Quarterly" autoComplete="off" />
      <div className="space-y-3">
        <Field label="Length" hint="in days" name="days" value={days} onChange={(event) => setDays(event.target.value)} inputMode="numeric" autoComplete="off" />
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((option) => {
            const on = days === String(option.days)
            return (
              <button key={option.days} type="button" aria-pressed={on} onClick={() => setDays(String(option.days))} className={cn("h-11 rounded-full px-4 text-sm font-medium transition", on ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
                {option.label}
              </button>
            )
          })}
        </div>
      </div>
      <Field label="Price" hint="₹" name="amount" defaultValue={plan?.amount ?? ""} inputMode="decimal" placeholder="2999" autoComplete="off" />
    </>
  )
}
