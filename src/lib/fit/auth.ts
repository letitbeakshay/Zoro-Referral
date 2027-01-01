import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { NextResponse } from "next/server"
import { readSession } from "./session"

/** The gym whose QR codes point at the public referral pages. */
export const PUBLIC_GYM_ID = "default"

export type Staff = {
  userId: string
  email: string
  name: string | null
  gymId: string
  gym: { name: string; timezone: string }
}

// Looked up once per request, however many parts of the page ask.
const getStaff = cache((): Promise<Staff | null> => readSession())

/** For pages and server actions. Every query must then filter by staff.gymId. */
export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff()
  if (!staff) redirect("/login")
  return staff
}

/** For route handlers: returns a ready-made error response instead of redirecting. */
export async function requireStaffApi(): Promise<
  { staff: Staff; denied: null } | { staff: null; denied: NextResponse }
> {
  const staff = await getStaff()
  if (staff) return { staff, denied: null }
  return { staff: null, denied: NextResponse.json({ error: "Please sign in" }, { status: 401 }) }
}
