import { createClient } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"
import { endSession, startSession } from "@/lib/fit/session"
import { SESSION_COOKIE, sessionCookie } from "@/lib/fit/session-cookie"
import { prisma } from "@/lib/prisma"

/** Signs in this phone, given the proof Supabase hands out for a correct password. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  if (typeof body?.token !== "string") return NextResponse.json({ error: "Please sign in" }, { status: 400 })

  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.auth.getUser(body.token)
  if (error || !data.user) return NextResponse.json({ error: "Please sign in" }, { status: 401 })

  const staff = await prisma.gymStaff.findUnique({ where: { userId: data.user.id }, select: { userId: true } })
  if (!staff) return NextResponse.json({ error: "This account isn't linked to a gym" }, { status: 403 })

  const response = new NextResponse(null, { status: 204 })
  // Left over from when Supabase kept people signed in.
  for (const { name } of request.cookies.getAll()) if (name.startsWith("sb-")) response.cookies.delete(name)
  response.cookies.set(sessionCookie(await startSession(staff.userId), isSecure(request)))
  return response
}

export async function DELETE() {
  await endSession()
  const response = new NextResponse(null, { status: 204 })
  response.cookies.delete(SESSION_COOKIE)
  return response
}

function isSecure(request: NextRequest): boolean {
  return (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).startsWith("https")
}
