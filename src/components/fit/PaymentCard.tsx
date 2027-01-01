"use client"

import * as React from "react"
import { recordPayment } from "@/app/admin/actions"
import { formatMoney } from "@/lib/fit/money"
import { ActionForm } from "./ActionForm"
import { AnimatedNumber } from "./AnimatedNumber"
import { PAYMENT_METHODS } from "@/lib/fit/options"
import { Choice, Field } from "./ui"

/** What a member owes, and a form to take a full or part payment. */
export function PaymentCard({ memberId, owes }: { memberId: string; owes: number }) {
  const [received, setReceived] = React.useState<{ amount: number; count: number } | null>(null)

  async function pay(form: FormData) {
    const result = await recordPayment(memberId, form)
    if (result?.error) return result
    setReceived((last) => ({ amount: Number(form.get("paid")), count: (last?.count ?? 0) + 1 }))
  }

  if (owes <= 0 && !received) return null
  return (
    <section className={`space-y-4 rounded-3xl p-5 transition-colors duration-500 ${owes > 0 ? "bg-warn-soft" : "bg-good-soft"}`}>
      {received && (
        <p role="status" className="flex items-center gap-3 font-medium text-good">
          {/* Success check by Transitions.dev, styles in globals.css */}
          <span key={received.count} className="t-success-check" data-state="in" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" className="size-8">
              <circle cx="12" cy="12" r="12" fill="currentColor" />
              <path d="m7 12.5 3.5 3.5L17 9" stroke="white" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          {formatMoney(received.amount)} received{owes <= 0 && ". Nothing left to pay."}
        </p>
      )}
      {owes > 0 && (
        <>
          <div>
            <h2 className="text-sm font-medium text-warn">Still to pay</h2>
            <p className="text-3xl font-medium tracking-tight"><AnimatedNumber id={`owes:${memberId}`} value={owes} format="money" /></p>
          </div>
          <ActionForm key={owes} action={pay} submitLabel="Record payment">
            <Field label="Amount received" hint="₹" name="paid" inputMode="decimal" defaultValue={owes} autoComplete="off" />
            <Choice label="Paid by" name="method" options={Object.fromEntries(PAYMENT_METHODS.map((item) => [item, item]))} />
          </ActionForm>
        </>
      )}
    </section>
  )
}
