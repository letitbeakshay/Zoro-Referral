import Link from "next/link"
import { Plus } from "lucide-react"
import type { Prisma } from "@prisma/client"
import { ListControls } from "@/components/fit/ListControls"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { buttonStyles, Empty, PageHeader, PersonRow } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { countLeads, LEAD_FILTERS, leadFilterWhere, leadSearchWhere, type LeadFilter } from "@/lib/fit/data"
import { followUpStatus, todayIn } from "@/lib/fit/dates"
import { INTEREST } from "@/lib/fit/options"
import { leadMessage } from "@/lib/fit/messages"
import { displayPhone, whatsappLink } from "@/lib/fit/phone"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Leads" }

const PAGE = 50

export default async function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  const { gymId, gym } = await requireStaff()
  const params = await searchParams
  const show = (typeof params.show === "string" && params.show in LEAD_FILTERS ? params.show : "all") as LeadFilter
  const query = typeof params.q === "string" ? params.q.trim() : ""
  const limit = Math.min(Math.max(Number(params.limit) || PAGE, PAGE), 1000)
  const today = todayIn(gym.timezone)

  const where: Prisma.LeadWhereInput = { gymId, ...leadFilterWhere(show, today), ...leadSearchWhere(query) }

  const [counts, total, leads] = await Promise.all([
    countLeads(gymId, today, query),
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy:
        show === "open" || show === "due"
          ? [{ followUpOn: { sort: "asc", nulls: "last" } }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }],
      take: limit,
    }),
  ])
  const more = new URLSearchParams({ show, ...(query ? { q: query } : {}), limit: String(limit + PAGE) })

  return (
    <Screen className="space-y-4">
      <PageHeader title="Leads" action={<Link href="/admin/leads/new" className={`${buttonStyles.primary} h-11 px-4`}><Plus className="size-4.5" /> Add</Link>} />
      <ListControls basePath="/admin/leads" filters={LEAD_FILTERS} counts={counts} current={show} query={query} placeholder="Name or phone" />
      {leads.length ? (
        <>
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {leads.map((lead) => (
              <PersonRow
                key={lead.id}
                href={`/admin/leads/${lead.id}`}
                name={lead.name}
                detail={`${displayPhone(lead.phone)} · ${INTEREST[lead.interest as keyof typeof INTEREST] ?? "Medium"} chance`}
                pill={
                  lead.status === "converted" ? { label: "Joined", tone: "good" }
                  : lead.status === "lost" ? { label: "Not interested", tone: "plain" }
                  : followUpStatus(lead.followUpOn, today)
                }
                action={lead.status === "open" && <WhatsAppButton name={lead.name} leadId={lead.id} href={whatsappLink(lead.phone, leadMessage(lead.name, gym.name))} />}
              />
            ))}
          </ul>
          {total > leads.length && (
            <Link href={`/admin/leads?${more}`} scroll={false} className={`${buttonStyles.soft} w-full`}>
              Show more ({total - leads.length} left)
            </Link>
          )}
        </>
      ) : query ? (
        <Empty title={`No match for “${query}”`}>
          {show === "all"
            ? <>They may have joined already. <Link href={`/admin/members?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search members</Link></>
            : <Link href={`/admin/leads?${new URLSearchParams({ q: query })}`} className="underline underline-offset-4">Search all leads</Link>}
        </Empty>
      ) : (
        <Empty title={show === "due" ? "You're all caught up" : "No leads here yet"}>
          {(show === "open" || show === "all") && <Link href="/admin/leads/new" className="underline underline-offset-4">Add a lead</Link>}
        </Empty>
      )}
    </Screen>
  )
}
