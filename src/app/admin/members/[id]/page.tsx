import Link from "next/link"
import { notFound } from "next/navigation"
import { Pencil, Phone, Trash2 } from "lucide-react"
import { deleteMembership, recordPayment } from "@/app/admin/actions"
import { ActionButton, ActionForm } from "@/components/fit/ActionForm"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { Avatar, Empty, Field, PageHeader, Pill, Section } from "@/components/fit/ui"
import { requireStaff } from "@/lib/fit/auth"
import { expiryStatus, formatDate, todayIn, toYmd } from "@/lib/fit/dates"
import { memberMessage } from "@/lib/fit/messages"
import { formatMoney } from "@/lib/fit/money"
import { GENDERS } from "@/lib/fit/options"
import { displayPhone, telLink, whatsappLink } from "@/lib/fit/phone"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Member" }

export default async function MemberPage({ params }: PageProps<"/admin/members/[id]">) {
  const { gymId, gym } = await requireStaff()
  const { id } = await params
  const member = await prisma.member.findFirst({
    where: { id, gymId },
    include: { memberships: { orderBy: [{ endsOn: "desc" }, { createdAt: "desc" }] } },
  })
  if (!member) notFound()

  const today = todayIn(gym.timezone)
  const status = expiryStatus(member.expiresOn, today)
  const end = member.expiresOn ? toYmd(member.expiresOn) : null
  const owes = Number(member.balanceDue)

  const details = [
    ["Joined", member.joinedOn && formatDate(toYmd(member.joinedOn))],
    ["Member ID", member.membershipId],
    ["Last messaged", member.lastContactedOn && formatDate(toYmd(member.lastContactedOn))],
    ["Blood group", member.bloodGroup],
    ["Email", member.email],
    ["Gender", member.gender && GENDERS[member.gender as keyof typeof GENDERS]],
    ["Date of birth", member.dateOfBirth && formatDate(toYmd(member.dateOfBirth))],
    ["Referral code", member.referralCode],
  ].filter(([, value]) => value)

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Member" back="/admin/members" action={
        <Link href={`/admin/members/${id}/edit`} aria-label="Edit member" className="flex size-11 items-center justify-center rounded-full bg-muted hover:bg-accent"><Pencil className="size-4.5" /></Link>
      } />

      <section className="space-y-6 rounded-[2rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar name={member.name} src={member.avatar} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-semibold tracking-tight">{member.name}</p>
            <p className="text-white/70 tabular-nums">{displayPhone(member.phone)}</p>
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm text-white/65">{member.planName ?? "Membership"}</p>
            <p className="text-3xl font-medium tracking-tight">{end ? formatDate(end) : "No plan yet"}</p>
          </div>
          {end && <Pill tone={status.tone}>{status.label}</Pill>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a href={telLink(member.phone)} className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 font-medium"><Phone className="size-4.5" /> Call</a>
          <WhatsAppButton name={member.name} memberId={id} href={whatsappLink(member.phone, memberMessage(member, gym.name, today))} className="h-12 rounded-full border border-white/25 font-medium">WhatsApp</WhatsAppButton>
          <Link href={`/admin/members/${id}/renew`} className="col-span-2 flex h-12 items-center justify-center rounded-full bg-white font-medium text-black">
            {end ? "Renew membership" : "Add membership"}
          </Link>
        </div>
      </section>

      {owes > 0 && (
        <section className="space-y-4 rounded-3xl bg-warn-soft p-5">
          <div>
            <h2 className="text-sm font-medium text-warn">Still to pay</h2>
            <p className="text-3xl font-medium tracking-tight tabular-nums">{formatMoney(owes)}</p>
          </div>
          <ActionForm key={owes} action={recordPayment.bind(null, id)} submitLabel="Record payment">
            <Field label="Amount received" hint="₹" name="paid" inputMode="decimal" defaultValue={owes} autoComplete="off" />
          </ActionForm>
        </section>
      )}

      <Section title="Memberships">
        {member.memberships.length ? (
          <ul className="space-y-2">
            {member.memberships.map((item) => {
              const starts = toYmd(item.startsOn)
              const itemStatus = starts > today
                ? { label: "Upcoming", tone: "plain" as const }
                : expiryStatus(item.endsOn, today)
              return (
                <li key={item.id} className="flex items-center gap-2 rounded-2xl bg-muted py-3 pr-1 pl-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.planName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(starts)} to {formatDate(toYmd(item.endsOn))}
                      {item.amount && <span className="whitespace-nowrap"> · {formatMoney(item.amount)}</span>}
                    </p>
                  </div>
                  <Pill tone={itemStatus.tone}>{itemStatus.label}</Pill>
                  <ActionButton action={deleteMembership.bind(null, item.id)} confirm={`Remove the ${item.planName} membership from ${member.name}? This can't be undone.`} done="Membership removed" aria-label={`Remove ${item.planName}`} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-bad">
                    <Trash2 className="size-4.5" />
                  </ActionButton>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty title="No memberships yet"><Link href={`/admin/members/${id}/renew`} className="underline underline-offset-4">Add one</Link></Empty>
        )}
      </Section>

      <Section title="Details">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-3xl bg-muted p-5 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium break-words">{value}</dd></div>
          ))}
          {member.notes && <div className="col-span-2"><dt className="text-muted-foreground">Notes</dt><dd className="mt-0.5 whitespace-pre-wrap break-words">{member.notes}</dd></div>}
        </dl>
      </Section>
    </div>
  )
}
