import Link from "next/link"
import { ChevronRight, CreditCard, Gift, KeyRound, LogOut, ReceiptText, UserRound, type LucideIcon } from "lucide-react"
import { setMyPhoto } from "@/app/admin/actions"
import { PhotoButton } from "@/components/fit/PhotoButton"
import { SignOutButton } from "@/components/fit/SignOutButton"
import { Avatar, PageHeader } from "@/components/fit/ui"
import { Screen } from "@/components/fit/Screen"
import { requireStaff } from "@/lib/fit/auth"
import { staffPhoto } from "@/lib/fit/data"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "Profile" }

const row = "flex min-h-17 w-full items-center gap-4 rounded-2xl bg-muted p-3 text-left transition hover:bg-accent active:scale-[0.99]"

function Icon({ icon: Glyph }: { icon: LucideIcon }) {
  return <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-background"><Glyph className="size-5" /></span>
}

function Option({ href, icon, label, detail }: { href: string; icon: LucideIcon; label: string; detail: string }) {
  return (
    <li>
      <Link href={href} prefetch className={row}>
        <Icon icon={icon} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{label}</span>
          <span className="block truncate text-sm text-muted-foreground">{detail}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )
}

export default async function ProfilePage() {
  const staff = await requireStaff()
  const { gymId, gym } = staff
  const [photo, plans, referrals, fresh] = await Promise.all([
    staffPhoto(staff.userId),
    prisma.plan.count({ where: { gymId } }),
    prisma.referral.count({ where: { referrer: { gymId } } }),
    prisma.referral.count({ where: { status: "lead", referrer: { gymId } } }),
  ])
  const name = staff.name || gym.name

  return (
    <Screen className="max-w-2xl space-y-4">
      <PageHeader title="Profile" />
      <section className="flex items-center gap-5 rounded-[2rem] bg-linear-to-b from-[#333337] to-[#0d0d0f] p-5 text-white">
        <PhotoButton action={setMyPhoto} name={name} hasPhoto={Boolean(photo)}><Avatar name={name} src={photo} size="lg" /></PhotoButton>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold tracking-tight">{name}</h2>
          <p className="truncate text-sm text-white/65">{staff.email}</p>
          {staff.name && <p className="truncate text-sm text-white/65">{gym.name}</p>}
        </div>
      </section>

      <Link href="/admin/referrals" prefetch className="flex items-center gap-4 rounded-3xl bg-warn-soft p-5 transition active:scale-[0.99]">
        <Icon icon={Gift} />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold tracking-tight">Referrals</span>
          <span className="block text-sm text-muted-foreground">{referrals ? `${referrals} so far. ` : ""}Friends referred, codes, rewards and the offer</span>
        </span>
        {fresh > 0 && <span className="rounded-full bg-[#ffb02e] px-2.5 py-1 text-xs font-semibold text-black tabular-nums">{fresh} new</span>}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>

      <ul className="space-y-2">
        <Option href="/admin/profile/plans" icon={CreditCard} label="Plans" detail={plans ? `${plans} plan${plans === 1 ? "" : "s"}: add, edit or remove` : "Add what your gym sells"} />
        <Option href="/admin/profile/gym" icon={ReceiptText} label="Gym and invoice details" detail="Name, phone and address on invoices" />
        <Option href="/admin/profile/details" icon={UserRound} label="Your name and picture" detail={staff.name ?? "Add your name"} />
        <Option href="/admin/profile/password" icon={KeyRound} label="Change password" detail="For signing in to this app" />
        <li>
          <SignOutButton className={row}>
            <Icon icon={LogOut} />
            <span className="font-medium">Sign out</span>
          </SignOutButton>
        </li>
      </ul>
    </Screen>
  )
}
