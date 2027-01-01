import "server-only"
import { createHash, randomBytes } from "crypto"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { SESSION_COOKIE, SESSION_DAYS } from "./session-cookie"

/*
 * Supabase checks the password; staying signed in is kept here. Supabase swaps
 * its key every hour and cancels the login if an old one is used again, which
 * happens on iPhones: Safari and the home-screen app start from the same copy.
 * This key never changes, and each phone has its own, so none affects another.
 */

const HOUR = 3_600_000
const expiry = () => new Date(Date.now() - SESSION_DAYS * 24 * HOUR)

/** Only the hash is stored, so the table can't be used to sign in. */
const hash = (token: string) => createHash("sha256").update(token).digest("hex")

async function currentId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return token ? hash(token) : null
}

/** Starts a session for one phone and returns the key for its cookie. */
export async function startSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url")
  await prisma.staffSession.create({ data: { id: hash(token), userId } })
  await prisma.staffSession.deleteMany({ where: { lastSeenAt: { lt: expiry() } } })
  return token
}

/** Who is signed in on this phone. Counts as activity, noted at most once an hour. */
export async function readSession() {
  const id = await currentId()
  if (!id) return null
  const session = await prisma.staffSession.findFirst({
    where: { id, lastSeenAt: { gte: expiry() } },
    select: {
      lastSeenAt: true,
      staff: { select: { userId: true, email: true, name: true, gymId: true, gym: { select: { name: true, timezone: true } } } },
    },
  })
  if (!session) return null
  if (session.lastSeenAt.getTime() < Date.now() - HOUR) {
    await prisma.staffSession.updateMany({ where: { id }, data: { lastSeenAt: new Date() } })
  }
  return session.staff
}

/** Signs out this phone only. */
export async function endSession() {
  const id = await currentId()
  if (id) await prisma.staffSession.deleteMany({ where: { id } })
}

/** Signs out every other phone using this login, after its password changed. */
export async function endOtherSessions(userId: string) {
  const id = await currentId()
  await prisma.staffSession.deleteMany({ where: { userId, ...(id ? { id: { not: id } } : {}) } })
}
