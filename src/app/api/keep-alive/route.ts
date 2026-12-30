import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

// Supabase pauses free projects after about a week without activity. Vercel
// Cron calls this once a day (see vercel.json), which is one tiny query and one
// Auth request: well inside the window even if a few runs are missed.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const [database, auth] = await Promise.allSettled([
    prisma.gym.findFirst({ select: { id: true } }),
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: {
        apikey:
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
          "",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }).then((response) => {
      if (!response.ok) throw new Error(`Auth responded ${response.status}`)
    }),
  ])

  for (const result of [database, auth]) {
    if (result.status === "rejected") console.error("Keep-alive failed:", result.reason)
  }
  const ok = database.status === "fulfilled" && auth.status === "fulfilled"
  // A failing status makes the run show up as an error in Vercel's cron logs.
  return NextResponse.json({ database: database.status, auth: auth.status }, { status: ok ? 200 : 503 })
}
