import { BackLink } from "@/components/fit/BackLink"
import { ReferralTabs } from "@/components/fit/ReferralTabs"

export const metadata = { title: "Referrals" }

export default function ReferralsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="fit-top space-y-3">
        <div className="flex items-center gap-3">
          <BackLink href="/admin/profile" />
          <p className="text-2xl font-semibold tracking-tight">Referrals</p>
        </div>
        <ReferralTabs />
      </div>
      {children}
    </div>
  )
}
