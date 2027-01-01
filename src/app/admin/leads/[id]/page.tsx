import Link from "next/link"
import { notFound } from "next/navigation"
import { Pencil, Phone } from "lucide-react"
import { deleteLead, setLeadStatus } from "@/app/admin/actions"
import { ActionButton } from "@/components/fit/ActionForm"
import { ActivityLog } from "@/components/fit/ActivityLog"
import { FollowUpPicker } from "@/components/fit/FollowUpPicker"
import { Avatar, buttonStyles, PageHeader, Pill } from "@/components/fit/ui"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { followUpStatus, formatDate, todayIn, toYmd } from "@/lib/fit/dates"
import { INTEREST } from "@/lib/fit/options"
import { leadMessage } from "@/lib/fit/messages"
import { displayPhone, telLink, whatsappLink } from "@/lib/fit/phone"
import { leadTimeline } from "@/lib/fit/timeline"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Lead" }

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  const { gymId, gym } = await requireStaff()
  const { id } = await params
  const lead = await prisma.lead.findFirst({ where: { id, gymId } })
  if (!lead) notFound()

  const timeline = await leadTimeline(gymId, lead, gym.timezone)
  const today = todayIn(gym.timezone)
  const status = followUpStatus(lead.followUpOn, today)

  return (
    <Screen className="max-w-2xl space-y-4">
      <PageHeader title="Lead" back="/admin/leads" action={
        <Link href={`/admin/leads/${id}/edit`} aria-label="Edit lead" className="flex size-11 items-center justify-center rounded-full bg-muted hover:bg-accent"><Pencil className="size-4.5" /></Link>
      } />

      <section className="space-y-5 rounded-[2rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar name={lead.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-xl font-semibold tracking-tight">{lead.name}</p>
            <p className="text-white/70 tabular-nums">{displayPhone(lead.phone)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a href={telLink(lead.phone)} className="flex h-12 items-center justify-center gap-2 rounded-full bg-white font-medium text-black"><Phone className="size-4.5" /> Call</a>
          <WhatsAppButton name={lead.name} leadId={id} href={whatsappLink(lead.phone, leadMessage(lead.name, gym.name))} className="h-12 rounded-full border border-white/25 font-medium">WhatsApp</WhatsAppButton>
        </div>
      </section>

      {lead.status === "open" && (
        <section className="space-y-4 rounded-3xl bg-muted p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Follow-up</h2>
              <p className="text-sm text-muted-foreground">{lead.followUpOn ? formatDate(toYmd(lead.followUpOn)) : "No date yet"}</p>
            </div>
            {lead.followUpOn && <Pill tone={status.tone}>{status.label}</Pill>}
          </div>
          <FollowUpPicker leadId={id} today={today} />
        </section>
      )}

      <ActivityLog who={{ leadId: id }} entries={timeline} />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-3xl bg-muted p-5 text-sm">
        <div><dt className="text-muted-foreground">Source</dt><dd className="mt-0.5 font-medium">{lead.source}</dd></div>
        <div><dt className="text-muted-foreground">Chance of joining</dt><dd className="mt-0.5 font-medium">{INTEREST[lead.interest as keyof typeof INTEREST] ?? "Medium"}</dd></div>
        <div className="col-span-2"><dt className="text-muted-foreground">Added</dt><dd className="mt-0.5 font-medium">{formatDate(toYmd(lead.createdAt))}</dd></div>
        {lead.notes && <div className="col-span-2"><dt className="text-muted-foreground">Notes</dt><dd className="mt-0.5 whitespace-pre-wrap break-words">{lead.notes}</dd></div>}
      </dl>

      {lead.status === "open" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={`/admin/members/new?lead=${id}`} className={buttonStyles.primary}>Convert to member</Link>
          <ActionButton action={setLeadStatus.bind(null, id, "lost")} done="Marked as not interested" className={buttonStyles.soft}>Not interested</ActionButton>
        </div>
      )}
      {lead.status === "lost" && (
        <ActionButton action={setLeadStatus.bind(null, id, "open")} done="Lead reopened" className={`${buttonStyles.primary} w-full`}>Reopen lead</ActionButton>
      )}
      {lead.status === "converted" && lead.convertedMemberId && (
        <Link href={`/admin/members/${lead.convertedMemberId}`} className={`${buttonStyles.primary} w-full`}>View member</Link>
      )}
      <ActionButton action={deleteLead.bind(null, id)} confirm={`Delete ${lead.name} from your leads? This can't be undone.`} className="h-11 w-full text-sm font-medium text-bad">Delete lead</ActionButton>
    </Screen>
  )
}
