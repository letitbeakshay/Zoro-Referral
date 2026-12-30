import { headers } from "next/headers"
import { redirect } from "next/navigation"

/**
 * The main address opens the gym app, or its sign-in page. Referral links and
 * QR codes made before the referral page moved to /refer still land there.
 */
export default async function RootPage({ searchParams }: PageProps<"/">) {
  const { ref } = await searchParams
  if (typeof ref === "string" && ref) redirect(`/refer?ref=${encodeURIComponent(ref)}`)
  // The old address was only ever printed on referral material.
  if ((await headers()).get("host") === "zoro-referral.vercel.app") redirect("/refer")
  redirect("/admin/dashboard")
}
