import { ReferralTabs } from "@/components/fit/ReferralTabs"

export const metadata = { title: "Referrals" }

export default function ReferralsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <ReferralTabs />
      {children}
    </div>
  )
}
