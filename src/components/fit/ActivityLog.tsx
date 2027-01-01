"use client"

import * as React from "react"
import { Footprints, History, IndianRupee, MessageCircle, Phone, StickyNote, Trash2 } from "lucide-react"
import { addActivity, deleteActivity } from "@/app/admin/actions"
import { ACTIVITY_KINDS } from "@/lib/fit/options"
import type { Entry } from "@/lib/fit/timeline"
import { ActionButton, ActionForm } from "./ActionForm"
import { Choice, TextArea } from "./ui"

const ICONS: Record<string, typeof Phone> = { call: Phone, whatsapp: MessageCircle, visit: Footprints, note: StickyNote, payment: IndianRupee, event: History }

/** Everything said and done with a lead or member, newest first, and a place to add to it. */
export function ActivityLog({ who, entries }: { who: { leadId: string } | { memberId: string }; entries: Entry[] }) {
  const [saved, setSaved] = React.useState(0)

  async function add(form: FormData) {
    const result = await addActivity(who, form)
    if (result?.error) return result
    setSaved((count) => count + 1) // empties the form
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">Activity</h2>
      <div className="rounded-3xl border border-border p-4 sm:p-5">
        <ActionForm key={saved} action={add} submitLabel="Add to activity">
          <Choice label="What was it?" name="kind" defaultValue="call" options={ACTIVITY_KINDS} />
          <TextArea label="What did you talk about?" name="body" placeholder="Asked about the 3-month plan, will visit on Monday" />
        </ActionForm>
      </div>
      <ol className="space-y-1">
        {entries.map((entry) => {
          const Icon = ICONS[entry.kind] ?? History
          return (
            <li key={entry.id} className="flex gap-3 py-2">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="break-words whitespace-pre-wrap">{entry.text}</p>
                <p className="mt-0.5 text-sm break-words text-muted-foreground">
                  {[ACTIVITY_KINDS[entry.kind as keyof typeof ACTIVITY_KINDS], entry.when, entry.by].filter(Boolean).join(" · ")}
                </p>
              </div>
              {entry.removable && (
                <ActionButton action={deleteActivity.bind(null, entry.id)} confirm="Remove this from the activity?" done="Removed" aria-label="Remove this entry" className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-bad">
                  <Trash2 className="size-4" />
                </ActionButton>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
