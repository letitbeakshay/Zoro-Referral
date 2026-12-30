import type { Lead } from "@prisma/client"
import { toYmd } from "@/lib/fit/dates"
import { INTEREST, LEAD_SOURCES } from "@/lib/fit/options"
import { Choice, Field, TextArea } from "./ui"

export function LeadFields({ lead, defaultFollowUp }: { lead?: Lead; defaultFollowUp?: string }) {
  // Imported leads can carry a source that isn't in the standard list.
  const sources = lead && !LEAD_SOURCES.includes(lead.source) ? [...LEAD_SOURCES, lead.source] : LEAD_SOURCES
  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Name" name="name" defaultValue={lead?.name} autoComplete="off" />
        <Field label="Phone" name="phone" type="tel" defaultValue={lead?.phone} placeholder="98765 43210" autoComplete="off" />
      </div>
      <Choice label="How did they find you?" name="source" defaultValue={lead?.source ?? "Walk-in"} options={Object.fromEntries(sources.map((s) => [s, s]))} />
      <Choice label="Chance of joining" name="interest" defaultValue={lead?.interest ?? "medium"} options={INTEREST} />
      <Field label="Follow up on" name="followUpOn" type="date" defaultValue={lead ? (lead.followUpOn ? toYmd(lead.followUpOn) : "") : defaultFollowUp} />
      <TextArea label="Notes" hint="optional" name="notes" defaultValue={lead?.notes ?? ""} placeholder="Goals, preferred timing, plan they asked about" />
    </>
  )
}
