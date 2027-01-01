"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import type { UsualPlan } from "@/lib/fit/data"
import { daysBetween, isYmd, membershipEnd } from "@/lib/fit/dates"
import { formatMoney } from "@/lib/fit/money"
import { PAYMENT_METHODS } from "@/lib/fit/options"
import { Choice, Field } from "./ui"

const DURATIONS = [
  { days: 30, label: "1 month" },
  { days: 90, label: "3 months" },
  { days: 180, label: "6 months" },
  { days: 365, label: "1 year" },
]

const chip = "h-11 rounded-full px-4 text-sm font-medium transition"

/** Picking a plan fills in its usual length and price. Everything stays editable. */
export function MembershipFields({ defaultStart, defaultPlan = "", plans }: {
  defaultStart: string
  defaultPlan?: string
  plans: UsualPlan[]
}) {
  const [plan, setPlan] = React.useState(defaultPlan)
  const [start, setStart] = React.useState(defaultStart)
  const usual = plans.find((item) => item.name === defaultPlan)
  const [end, setEnd] = React.useState(membershipEnd(defaultStart, usual?.days ?? 30))
  const [amount, setAmount] = React.useState(usual?.amount?.toString() ?? "")
  const days = isYmd(start) && isYmd(end) ? daysBetween(start, end) + 1 : 0

  function changeStart(next: string) {
    setStart(next)
    if (days > 0 && isYmd(next)) setEnd(membershipEnd(next, days))
  }

  function changeDays(next: number) {
    if (isYmd(start)) setEnd(membershipEnd(start, next))
  }

  function choosePlan(item: UsualPlan) {
    setPlan(item.name)
    changeDays(item.days)
    setAmount(item.amount?.toString() ?? "")
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Field label="Plan" name="planName" value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="Monthly, Annual Elite, Couple offer" autoComplete="off" />
        {plans.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {plans.map((item) => (
              <button key={item.name} type="button" aria-pressed={plan === item.name} onClick={() => choosePlan(item)} className={cn(chip, plan === item.name ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted")}>
                {item.name}
                {item.amount !== null && <span className={cn("ml-1.5 font-normal", plan === item.name ? "text-white/65" : "text-muted-foreground")}>{formatMoney(item.amount)}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Length {days > 0 && <span className="font-normal text-muted-foreground">{days} days</span>}</p>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((option) => (
            <button key={option.days} type="button" aria-pressed={days === option.days} onClick={() => changeDays(option.days)} className={cn(chip, days === option.days ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
        <Field label="Starts" name="startsOn" type="date" value={start} onChange={(e) => changeStart(e.target.value)} />
        <Field label="Last day" name="endsOn" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
        <Field label="Paid now" hint="₹" name="amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="1499" autoComplete="off" />
        <Field label="Still to pay" hint="₹, if any" name="due" inputMode="decimal" placeholder="0" autoComplete="off" />
      </div>
      <Choice label="Paid by" name="method" options={Object.fromEntries(PAYMENT_METHODS.map((item) => [item, item]))} />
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
