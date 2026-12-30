"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { isYmd, membershipEnd } from "@/lib/fit/dates"
import { Field } from "./ui"

const DURATIONS = [
  { months: 1, label: "1 month" },
  { months: 3, label: "3 months" },
  { months: 6, label: "6 months" },
  { months: 12, label: "1 year" },
]

const chip = "h-11 rounded-full px-4 text-sm font-medium transition"

/** Plan, dates and amount. Picking a length fills the end date, which stays editable. */
export function MembershipFields({ defaultStart, defaultPlan = "", plans }: {
  defaultStart: string
  defaultPlan?: string
  plans: string[]
}) {
  const [plan, setPlan] = React.useState(defaultPlan)
  const [start, setStart] = React.useState(defaultStart)
  const [months, setMonths] = React.useState<number | null>(1)
  const [end, setEnd] = React.useState(membershipEnd(defaultStart, 1))

  function changeStart(next: string) {
    setStart(next)
    if (months && isYmd(next)) setEnd(membershipEnd(next, months))
  }

  function changeMonths(next: number) {
    setMonths(next)
    if (isYmd(start)) setEnd(membershipEnd(start, next))
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Field label="Plan" name="planName" value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Monthly, Annual Elite, Couple offer" autoComplete="off" />
        {plans.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {plans.map((name) => (
              <button key={name} type="button" aria-pressed={plan === name} onClick={() => setPlan(name)} className={cn(chip, plan === name ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted")}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Length</p>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((option) => (
            <button key={option.months} type="button" aria-pressed={months === option.months} onClick={() => changeMonths(option.months)} className={cn(chip, months === option.months ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
        <Field label="Starts" name="startsOn" type="date" value={start} onChange={(e) => changeStart(e.target.value)} />
        <Field label="Last day" name="endsOn" type="date" value={end} onChange={(e) => { setMonths(null); setEnd(e.target.value) }} />
      </div>
      <Field label="Amount" hint="₹, optional" name="amount" inputMode="decimal" placeholder="1499" autoComplete="off" />
    </div>
  )
}

/** The same fields behind a switch, for adding someone who hasn't bought a plan yet. */
export function OptionalMembership(props: React.ComponentProps<typeof MembershipFields>) {
  const [on, setOn] = React.useState(true)
  return (
    <div className="space-y-5 rounded-3xl border border-border p-4 sm:p-5">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block font-medium">Add a membership now</span>
          <span className="block text-sm text-muted-foreground">Turn off if they haven&apos;t picked a plan</span>
        </span>
        <input type="checkbox" role="switch" name="withPlan" checked={on} onChange={(e) => setOn(e.target.checked)} className="peer sr-only" />
        <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-[#c9c9ce] transition peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
      </label>
      {on && <MembershipFields {...props} />}
    </div>
  )
}
