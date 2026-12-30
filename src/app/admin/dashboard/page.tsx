import { ViewTransition } from "react"
import Form from "next/form"
import Link from "next/link"
import { ChevronRight, LogOut, Search } from "lucide-react"
import { AnimatedNumber } from "@/components/fit/AnimatedNumber"
import { SignOutButton } from "@/components/fit/SignOutButton"
import { Empty, PersonRow, Section } from "@/components/fit/ui"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { countLeads, countMembers, duesQueueWhere, leadFilterWhere, memberListSelect, monthlyMoney, renewalQueueWhere, withPhotos } from "@/lib/fit/data"
import { CONTACT_PAUSE_DAYS, daysBetween, EXPIRING_DAYS, expiryStatus, followUpStatus, formatMonth, RECENTLY_EXPIRED_DAYS, todayIn, toYmd } from "@/lib/fit/dates"
import { leadMessage, memberMessage } from "@/lib/fit/messages"
import { formatMoney } from "@/lib/fit/money"
import { displayPhone, whatsappLink } from "@/lib/fit/phone"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Home" }

const SHOWN = 5

export default async function HomePage() {
  const { gymId, gym } = await requireStaff()
  const today = todayIn(gym.timezone)

  const [members, leads, owed, renewalQueue, dues, dueLeads, months] = await Promise.all([
    countMembers(gymId, today),
    countLeads(gymId, today),
    prisma.member.aggregate({ where: { gymId }, _sum: { balanceDue: true } }),
    prisma.member.findMany({ where: { gymId, ...renewalQueueWhere(today) }, select: memberListSelect }),
    prisma.member.findMany({
      where: { gymId, ...duesQueueWhere(today) },
      orderBy: [{ balanceDue: "desc" }, { id: "asc" }],
      select: memberListSelect,
      take: SHOWN,
    }).then((rows) => withPhotos(gymId, rows)),
    prisma.lead.findMany({
      where: { gymId, ...leadFilterWhere("due", today) },
      orderBy: [{ followUpOn: "desc" }, { createdAt: "desc" }],
      take: SHOWN,
    }),
    monthlyMoney(gymId, today),
  ])
  const thisMonth = months[months.length - 1]

  // Closest to their expiry date first, whichever side of it they are on.
  const distance = (member: { expiresOn: Date | null }) => Math.abs(daysBetween(today, toYmd(member.expiresOn!)))
  const renewals = await withPhotos(gymId, renewalQueue.sort((a, b) => distance(a) - distance(b)).slice(0, SHOWN))
  const totalOwed = Number(owed._sum.balanceDue ?? 0)
  const resting = members.expiring + members.lapsed - renewalQueue.length

  const tiles = [
    { label: "Expiring", detail: `next ${EXPIRING_DAYS} days`, value: members.expiring, format: "count" as const, href: "/admin/members?show=expiring" },
    { label: "Expired", detail: `last ${RECENTLY_EXPIRED_DAYS} days`, value: members.lapsed, format: "count" as const, href: "/admin/members?show=lapsed" },
    { label: "To collect", detail: `${members.dues} member${members.dues === 1 ? "" : "s"}`, value: totalOwed, format: "shortMoney" as const, href: "/admin/members?show=dues" },
  ]

  return (
    <Screen className="space-y-8">
      <section className="-mx-4 -mt-4 rounded-b-[2.25rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] px-4 pt-5 pb-4 text-white md:mx-0 md:mt-0 md:rounded-[2.25rem] md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="truncate font-medium">{gym.name}</h1>
          <SignOutButton aria-label="Sign out" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/80 md:hidden">
            <LogOut className="size-4.5" />
          </SignOutButton>
        </div>
        <Link href="/admin/members?show=active" className="block py-7 text-center">
          <span className="block text-sm text-white/65">Active members</span>
          <span className="mt-1 block text-7xl font-medium tracking-tighter tabular-nums"><AnimatedNumber id="home:active" value={members.active} /></span>
          <span className="mt-1 block text-sm text-white/65">of {members.all} in total</span>
        </Link>
        <Form action="/admin/members" role="search" className="relative mb-2">
          <Search className="pointer-events-none absolute top-3.5 left-4 size-5 text-white/65" />
          <input type="search" name="q" aria-label="Find a member" placeholder="Find a member" autoComplete="off" className="h-12 w-full rounded-full border border-white/12 bg-white/10 pr-4 pl-12 text-base outline-none placeholder:text-white/65 focus:border-white/60" />
        </Form>
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((tile) => (
            <Link key={tile.label} href={tile.href} className="min-w-0 rounded-3xl border border-white/12 bg-white/6 p-3 transition hover:bg-white/12 min-[400px]:p-4">
              <span className="block text-2xl font-medium tracking-tight tabular-nums min-[360px]:text-3xl"><AnimatedNumber id={`home:${tile.label}`} value={tile.value} format={tile.format} /></span>
              <span className="mt-2 block text-sm font-medium">{tile.label}</span>
              <span className="block text-xs text-white/65">{tile.detail}</span>
            </Link>
          ))}
        </div>
      </section>

      <Link href="/admin/money" transitionTypes={["nav-forward"]} className="flex items-center gap-4 rounded-3xl bg-muted p-5 transition hover:bg-accent">
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">Received in {formatMonth(thisMonth.month)}</span>
          <span className="block text-3xl font-medium tracking-tight"><AnimatedNumber id="home:money" value={thisMonth.total} format="money" /></span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <Section title={`Renewals to chase${renewalQueue.length ? ` (${renewalQueue.length})` : ""}`} href="/admin/members?show=expiring">
          {renewals.length ? (
            <ul className="space-y-2">
              {renewals.map((member) => (
                <ViewTransition key={member.id} exit="row-leave" update="auto" default="none">
                  <PersonRow
                    href={`/admin/members/${member.id}`}
                    name={member.name}
                    photo={member.photo}
                    detail={member.planName ?? ""}
                    pill={expiryStatus(member.expiresOn, today)}
                    action={<WhatsAppButton name={member.name} memberId={member.id} href={whatsappLink(member.phone, memberMessage(member, gym.name, today))} />}
                  />
                </ViewTransition>
              ))}
            </ul>
          ) : (
            <Empty title="No renewals to chase" />
          )}
          {resting > 0 && (
            <p className="text-sm text-muted-foreground">{resting} messaged already. They return here after {CONTACT_PAUSE_DAYS} days if they haven&apos;t renewed.</p>
          )}
        </Section>

        {members.dues > 0 && (
          <Section title={`${formatMoney(totalOwed)} to collect`} href="/admin/members?show=dues">
            {dues.length ? (
              <ul className="space-y-2">
                {dues.map((member) => (
                  <ViewTransition key={member.id} exit="row-leave" update="auto" default="none">
                    <PersonRow
                      href={`/admin/members/${member.id}`}
                      name={member.name}
                      photo={member.photo}
                      detail={member.planName ?? displayPhone(member.phone)}
                      pill={{ label: `Owes ${formatMoney(member.balanceDue)}`, tone: "warn" }}
                      action={<WhatsAppButton name={member.name} memberId={member.id} href={whatsappLink(member.phone, memberMessage(member, gym.name, today))} />}
                    />
                  </ViewTransition>
                ))}
              </ul>
            ) : (
              <Empty title="Everyone has been reminded" />
            )}
          </Section>
        )}

        <Section title="Leads to call" href="/admin/leads?show=due">
          {dueLeads.length ? (
            <ul className="space-y-2">
              {dueLeads.map((lead) => (
                <PersonRow
                  key={lead.id}
                  href={`/admin/leads/${lead.id}`}
                  name={lead.name}
                  detail={`${displayPhone(lead.phone)} · ${lead.source}`}
                  pill={followUpStatus(lead.followUpOn, today)}
                  action={<WhatsAppButton name={lead.name} href={whatsappLink(lead.phone, leadMessage(lead.name, gym.name))} />}
                />
              ))}
            </ul>
          ) : (
            <Empty title={leads.open ? "No follow-ups due" : "No leads yet"}>
              <Link href="/admin/leads/new" className="underline underline-offset-4">Add a lead</Link>
            </Empty>
          )}
        </Section>

        {members.expired > 0 && (
          <Section title="Win back">
            <Link href="/admin/members?show=expired" className="flex items-center gap-4 rounded-3xl bg-muted p-5 transition hover:bg-accent">
              <span className="text-4xl font-medium tracking-tight tabular-nums">{members.expired}</span>
              <span className="min-w-0 flex-1 text-sm text-muted-foreground">past members left over {RECENTLY_EXPIRED_DAYS} days ago. Invite them back on WhatsApp.</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </Section>
        )}
      </div>
    </Screen>
  )
}
