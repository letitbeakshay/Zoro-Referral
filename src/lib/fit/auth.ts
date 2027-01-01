import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { createClient } from "@/lib/supabase/server"

/** The gym whose QR codes point at the public referral pages. */
export const PUBLIC_GYM_ID = "default"

export type Staff = {
  userId: string
  email: string
  name: string | null
  gymId: string
  gym: { name: string; timezone: string }
}

const getSession = cache(async (): Promise<{ signedIn: boolean; staff: Staff | null }> => {
  const supabase = await createClient()
  // Checks the token's signature here instead of asking Supabase on every request.
  // Access itself still comes from gym_staff below, so removing a row works at once.
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims.sub) return { signedIn: false, staff: null }

  const staff = await prisma.gymStaff.findUnique({
    where: { userId: data.claims.sub },
    select: { userId: true, email: true, name: true, gymId: true, gym: { select: { name: true, timezone: true } } },
  })
  return { signedIn: true, staff }
})

/** For pages and server actions. Every query must then filter by staff.gymId. */
export async function requireStaff(): Promise<Staff> {
  const { signedIn, staff } = await getSession()
  if (!signedIn) redirect("/login")
  if (!staff) redirect("/no-access")
  return staff
}

/** For route handlers: returns a ready-made error response instead of redirecting. */
export async function requireStaffApi(): Promise<
  { staff: Staff; denied: null } | { staff: null; denied: NextResponse }
> {
  const { signedIn, staff } = await getSession()
  if (staff) return { staff, denied: null }
  return {
    staff: null,
    denied: signedIn
      ? NextResponse.json({ error: "Your account is not linked to a gym" }, { status: 403 })
      : NextResponse.json({ error: "Please sign in" }, { status: 401 }),
  }
}
