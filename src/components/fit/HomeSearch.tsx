"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Search } from "lucide-react"
import { expiryStatus } from "@/lib/fit/dates"
import { searchPeople, type LeadRow, type MemberRow } from "@/lib/fit/lists"
import { displayPhone } from "@/lib/fit/phone"
import { useSettled } from "./ListControls"
import { leadPill } from "./PeopleLists"
import { PersonRow } from "./ui"

type People = { members: MemberRow[]; leads: LeadRow[]; today: string }

const SHOWN = 4
const asDate = (value: Date | null) => value && new Date(value) // JSON carries dates as text

/** Finds members and leads from Home. The names load when the box is tapped, then every letter answers at once. */
export function HomeSearch() {
  const router = useRouter()
  const [text, setText] = React.useState("")
  const [people, setPeople] = React.useState<People | null>(null)
  const [failed, setFailed] = React.useState(false)
  const settled = useSettled(text)

  async function load() {
    setFailed(false)
    try {
      const response = await fetch("/api/admin/people")
      if (!response.ok) throw new Error(String(response.status))
      const data: People = await response.json()
      setPeople({
        today: data.today,
        members: data.members.map((member) => ({ ...member, expiresOn: asDate(member.expiresOn), lastContactedOn: asDate(member.lastContactedOn) })),
        leads: data.leads.map((lead) => ({ ...lead, followUpOn: asDate(lead.followUpOn) })),
      })
    } catch {
      setFailed(true)
    }
  }

  const query = text.trim()
  const found = searchPeople(query)
  const members = query && people ? people.members.filter(found) : []
  // Someone who joined is already in the members.
  const leads = query && people ? people.leads.filter((lead) => lead.status !== "converted").filter(found) : []
  const all = (list: string) => `/admin/${list}?${new URLSearchParams({ q: query })}`

  return (
    <div className="relative mb-2">
      <form role="search" onSubmit={(event) => { event.preventDefault(); if (query) router.push(all(members.length || !leads.length ? "members" : "leads")) }}>
        <Search className="pointer-events-none absolute top-3.5 left-4 size-5 text-white/65" />
        <input
          type="search"
          name="q"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onFocus={load}
          aria-label="Find a member or lead"
          placeholder="Find a member or lead"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="search"
          className="h-12 w-full rounded-full border border-white/12 bg-white/10 pr-4 pl-12 text-base outline-none placeholder:text-white/65 focus:border-white/60"
        />
      </form>
      {query && (
        <div data-results className="mt-2 rounded-3xl bg-background p-2 text-foreground">
          {people ? (
            members.length || leads.length ? (
              <>
                <Results title="Members" total={members.length} onAll={() => router.push(all("members"))}>
                  {members.slice(0, SHOWN).map((member) => (
                    <PersonRow key={member.id} href={`/admin/members/${member.id}`} name={member.name} photo={member.photo} prefetch={settled} detail={displayPhone(member.phone)} pill={expiryStatus(member.expiresOn, people.today)} />
                  ))}
                </Results>
                <Results title="Leads" total={leads.length} onAll={() => router.push(all("leads"))}>
                  {leads.slice(0, SHOWN).map((lead) => (
                    <PersonRow key={lead.id} href={`/admin/leads/${lead.id}`} name={lead.name} prefetch={settled} detail={displayPhone(lead.phone)} pill={leadPill(lead, people.today)} />
                  ))}
                </Results>
              </>
            ) : (
              <p className="px-3 py-4 text-center text-sm text-muted-foreground">No member or lead matches “{query}”</p>
            )
          ) : failed ? (
            <p className="px-3 py-4 text-center text-sm">Couldn&apos;t load names. <button type="button" onClick={load} className="underline underline-offset-4">Try again</button></p>
          ) : (
            <p role="status" className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading names</p>
          )}
        </div>
      )}
    </div>
  )
}

function Results({ title, total, onAll, children }: { title: string; total: number; onAll: () => void; children: React.ReactNode }) {
  if (!total) return null
  return (
    <section>
      <div className="flex min-h-11 items-center justify-between px-3">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        {total > SHOWN && <button type="button" onClick={onAll} className="-mr-3 h-11 px-3 text-sm text-muted-foreground hover:text-foreground">See all {total}</button>}
      </div>
      <ul className="space-y-1.5">{children}</ul>
    </section>
  )
}
