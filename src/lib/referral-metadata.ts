import type { Metadata } from "next"

const title = "Zoro Gym | Bring a Friend Referral Program"
const description =
  "Refer your friends to Zoro Gym, earn 1-month extensions or credits, and help them save on quarterly or annual memberships."

/** Title and link preview for the public referral pages. */
export const referralMetadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Zoro Gym", type: "website" },
}
