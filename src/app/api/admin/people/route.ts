import { NextResponse } from "next/server"
import { requireStaffApi } from "@/lib/fit/auth"
import { listLeads, listMembers } from "@/lib/fit/data"
import { todayIn } from "@/lib/fit/dates"

/** Everyone at the gym, for the search on Home. */
export async function GET() {
  const { staff, denied } = await requireStaffApi()
  if (denied) return denied
  const [members, leads] = await Promise.all([listMembers(staff.gymId), listLeads(staff.gymId)])
  return NextResponse.json({ members, leads, today: todayIn(staff.gym.timezone) }, { headers: { "Cache-Control": "private, no-store" } })
}
