"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import type { ActionResult } from "@/app/admin/actions"
import { useToast } from "@/components/ui/toast"
import { buttonStyles } from "./ui"

/** Submits to a server action and keeps what was typed if it comes back with an error. */
export function ActionForm({ action, submitLabel, children }: {
  action: (form: FormData) => Promise<ActionResult>
  submitLabel: string
  children: React.ReactNode
}) {
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    for (const el of form.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid")
    setError(null)
    startTransition(async () => {
      const result = await action(data)
      if (!result?.error) return
      setError(result.error)
      const field = result.field ? form.elements.namedItem(result.field) : null
      if (field instanceof HTMLElement) {
        field.setAttribute("aria-invalid", "true")
        field.focus()
      }
    })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {children}
      {error && (
        <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${buttonStyles.primary} w-full sm:w-auto sm:min-w-48`}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {submitLabel}
      </button>
    </form>
  )
}

/** A single-tap server action, with an optional "are you sure" step. */
export function ActionButton({ action, confirm, done, className, children, ...props }: {
  action: () => Promise<ActionResult>
  confirm?: string
  done?: string
} & Omit<React.ComponentProps<"button">, "action" | "onClick" | "type">) {
  const [pending, startTransition] = React.useTransition()
  const { toast } = useToast()

  return (
    <button
      {...props}
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return
        startTransition(async () => {
          const result = await action()
          if (result?.error) toast({ type: "error", message: result.error })
          else if (done) toast({ type: "success", message: done })
        })
      }}
    >
      {children}
    </button>
  )
}
