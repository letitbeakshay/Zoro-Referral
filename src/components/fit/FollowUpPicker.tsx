"use client"

import * as React from "react"
import { setFollowUp } from "@/app/admin/actions"
import { useToast } from "@/components/ui/toast"
import { addDays, formatDate, nextMonday } from "@/lib/fit/dates"

export function FollowUpPicker({ leadId, today }: { leadId: string; today: string }) {
  const { toast } = useToast()
  const [pending, startTransition] = React.useTransition()

  function move(date: string) {
    if (!date) return
    startTransition(async () => {
      const result = await setFollowUp(leadId, date)
      if (result?.error) toast({ type: "error", message: result.error })
      else toast({ type: "success", message: `Follow-up moved to ${formatDate(date)}` })
    })
  }

  const options = [
    { label: "Tomorrow", date: addDays(today, 1) },
    { label: "In 3 days", date: addDays(today, 3) },
    { label: "Next Monday", date: nextMonday(today) },
  ]
  const chip = "inline-flex h-11 items-center rounded-full bg-background px-4 text-sm font-medium hover:bg-accent disabled:opacity-50"

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button key={option.label} type="button" disabled={pending} onClick={() => move(option.date)} className={chip}>
          {option.label}
        </button>
      ))}
      <input type="date" aria-label="Pick another date" min={today} disabled={pending} onChange={(event) => move(event.target.value)} className={chip} />
    </div>
  )
}
