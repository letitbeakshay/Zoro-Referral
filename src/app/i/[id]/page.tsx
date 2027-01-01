import { cache } from "react"
import type { Metadata, Viewport } from "next"
import { notFound } from "next/navigation"
import { Invoice } from "@/components/fit/Invoice"
import { PrintButton } from "@/components/fit/PrintButton"
import { invoiceNumber, loadInvoice } from "@/lib/fit/invoices"

const load = cache((id: string) => loadInvoice(id))

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" }

export async function generateMetadata({ params }: PageProps<"/i/[id]">): Promise<Metadata> {
  const found = await load((await params).id)
  if (!found) return { title: "Invoice not found", robots: { index: false } }
  const title = `Invoice ${invoiceNumber(found.invoice.number)}`
  const gym = found.gym.invoiceName ?? found.gym.name
  return {
    title: `${title} | ${gym}`,
    description: `From ${gym}`,
    openGraph: { title, description: `From ${gym}`, siteName: gym, type: "website" },
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  }
}

/** The link members get on WhatsApp. Opens without signing in. */
export default async function PublicInvoicePage({ params }: PageProps<"/i/[id]">) {
  const found = await load((await params).id)
  if (!found) notFound()
  return (
    <div data-fit="paper" className="min-h-dvh bg-muted px-4 py-6 print:bg-white print:p-0">
      <main className="mx-auto max-w-xl space-y-4">
        <Invoice {...found} />
        <PrintButton />
      </main>
    </div>
  )
}
