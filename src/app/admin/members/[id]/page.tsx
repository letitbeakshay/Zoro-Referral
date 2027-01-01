import Link from "next/link"
import { notFound } from "next/navigation"
import { FileText, Pencil, Phone, Trash2 } from "lucide-react"
import { createInvoice, deleteMembership, setMemberPhoto } from "@/app/admin/actions"
import { ActionButton } from "@/components/fit/ActionForm"
import { ActivityLog } from "@/components/fit/ActivityLog"
import { PhotoButton } from "@/components/fit/PhotoButton"
import { PaymentCard } from "@/components/fit/PaymentCard"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { Avatar, Empty, PageHeader, Pill, Section } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { expiryStatus, formatDate, todayIn, toYmd } from "@/lib/fit/dates"
import { invoiceBalances, invoiceNumber, invoiceUrl } from "@/lib/fit/invoices"
import { invoiceMessage, memberMessage } from "@/lib/fit/messages"
import { formatMoney } from "@/lib/fit/money"
import { GENDERS } from "@/lib/fit/options"
import { displayPhone, telLink, whatsappLink } from "@/lib/fit/phone"
import { memberTimeline } from "@/lib/fit/timeline"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Member" }

export default async function MemberPage({ params }: PageProps<"/admin/members/[id]">) {
  const { gymId, gym } = await requireStaff()
  const { id } = await params
  const [member, billing, timeline] = await Promise.all([
    prisma.member.findFirst({
      where: { id, gymId },
      include: { memberships: { orderBy: [{ endsOn: "desc" }, { createdAt: "desc" }], include: { invoice: true } }, invoices: true },
    }),
    prisma.gym.findUniqueOrThrow({ where: { id: gymId }, select: { name: true, invoiceName: true } }),
    memberTimeline(gymId, id, gym.timezone),
  ])
  if (!member) notFound()
  const balances = invoiceBalances(member.invoices, member.balanceDue)
  const urls = new Map(await Promise.all(member.invoices.map(async (invoice) => [invoice.id, await invoiceUrl(invoice.id)] as const)))

  const today = todayIn(gym.timezone)
  const status = expiryStatus(member.expiresOn, today)
  const end = member.expiresOn ? toYmd(member.expiresOn) : null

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
    <Screen className="max-w-2xl space-y-6">
      <PageHeader title="Member" back="/admin/members" action={
        <Link href={`/admin/members/${id}/edit`} aria-label="Edit member" className="flex size-11 items-center justify-center rounded-full bg-muted hover:bg-accent"><Pencil className="size-4.5" /></Link>
      } />

      <section className="space-y-6 rounded-[2rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] p-5 text-white">
        <div className="flex items-center gap-4">
          <PhotoButton action={setMemberPhoto.bind(null, id)} name={member.name} hasPhoto={Boolean(member.avatar)}>
            <Avatar name={member.name} src={member.avatar} size="lg" />
          </PhotoButton>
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

      <PaymentCard memberId={id} owes={Number(member.balanceDue)} />

      <Section title="Memberships">
        {member.memberships.length ? (
          <ul className="space-y-2">
            {member.memberships.map((item) => {
              const starts = toYmd(item.startsOn)
              const { invoice } = item
              const itemStatus = starts > today
                ? { label: "Upcoming", tone: "plain" as const }
                : expiryStatus(item.endsOn, today)
              return (
                <li key={item.id} className="rounded-2xl bg-muted py-3 pr-1 pl-4">
                  <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.planName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(starts)} to {formatDate(toYmd(item.endsOn))}
                      {item.amount && <span className="whitespace-nowrap"> · {formatMoney(item.amount)}</span>}
                    </p>
                  </div>
                  <Pill tone={itemStatus.tone}>{itemStatus.label}</Pill>
                  <ActionButton action={deleteMembership.bind(null, item.id)} confirm={`Remove the ${item.planName} membership from ${member.name}? Any payment for it is removed too. This can't be undone.`} done="Membership removed" aria-label={`Remove ${item.planName}`} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-bad">
                    <Trash2 className="size-4.5" />
                  </ActionButton>
                  </div>
                  {invoice ? (
                    <div className="mt-2 flex gap-2 pr-3">
                      <Link href={`/admin/members/${id}/invoice/${invoice.id}`} prefetch className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-background px-3 text-sm font-medium hover:bg-accent"><FileText className="size-4 shrink-0" /> <span className="truncate">{invoiceNumber(invoice.number)}</span></Link>
                      <WhatsAppButton name={`${member.name} the invoice`} memberId={id} invoice={invoiceNumber(invoice.number)} href={whatsappLink(member.phone, invoiceMessage({
                        name: member.name, planName: item.planName, endsOn: toYmd(item.endsOn), total: Number(invoice.total),
                        paid: Number(invoice.total.minus(balances.get(invoice.id) ?? 0)), balance: Number(balances.get(invoice.id) ?? 0),
                        number: invoiceNumber(invoice.number), url: urls.get(invoice.id)!, gymName: billing.invoiceName ?? billing.name,
                      }))} className="h-11 flex-1 rounded-full bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground">Send invoice</WhatsAppButton>
                    </div>
                  ) : Number(item.amount) > 0 && (
                    <ActionButton action={createInvoice.bind(null, item.id)} done="Invoice ready to send" className="mt-2 flex h-11 items-center justify-center gap-2 rounded-full bg-background px-4 text-sm font-medium hover:bg-accent disabled:opacity-50"><FileText className="size-4" /> Create invoice</ActionButton>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty title="No memberships yet"><Link href={`/admin/members/${id}/renew`} className="underline underline-offset-4">Add one</Link></Empty>
        )}
      </Section>

      <ActivityLog who={{ memberId: id }} entries={timeline} />

      <Section title="Details">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-3xl bg-muted p-5 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium break-words">{value}</dd></div>
          ))}
          {member.notes && <div className="col-span-2"><dt className="text-muted-foreground">Notes</dt><dd className="mt-0.5 whitespace-pre-wrap break-words">{member.notes}</dd></div>}
        </dl>
      </Section>
    </Screen>
  )
}
