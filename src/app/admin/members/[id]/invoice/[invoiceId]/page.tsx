import { notFound } from "next/navigation"
import { Invoice } from "@/components/fit/Invoice"
import { PrintButton } from "@/components/fit/PrintButton"
import { Screen } from "@/components/fit/Screen"
import { buttonStyles, PageHeader } from "@/components/fit/ui"
import { WhatsAppButton } from "@/components/fit/WhatsAppButton"
import { requireStaff } from "@/lib/fit/auth"
import { toYmd } from "@/lib/fit/dates"
import { invoiceNumber, invoiceUrl, loadInvoice } from "@/lib/fit/invoices"
import { invoiceMessage } from "@/lib/fit/messages"
import { whatsappLink } from "@/lib/fit/phone"

export const metadata = { title: "Invoice" }

export default async function InvoicePage({ params }: PageProps<"/admin/members/[id]/invoice/[invoiceId]">) {
  const { gymId } = await requireStaff()
  const { id, invoiceId } = await params
  const found = await loadInvoice(invoiceId, gymId)
  if (!found || found.invoice.memberId !== id) notFound()
  const { invoice, balance, gym, member } = found
  const number = invoiceNumber(invoice.number)
  const total = Number(invoice.total)
  const message = invoiceMessage({
    name: member.name, planName: invoice.planName, endsOn: toYmd(invoice.endsOn), total, paid: total - balance, balance,
    number, url: await invoiceUrl(invoice.id), gymName: gym.invoiceName ?? gym.name,
  })

  return (
    <Screen className="max-w-xl space-y-4">
      <PageHeader title={number} back={`/admin/members/${id}`} />
      <Invoice invoice={invoice} balance={balance} gym={gym} />
      {!invoice.cancelledAt && (
        <WhatsAppButton name={`${member.name} the invoice`} memberId={id} invoice={number} href={whatsappLink(member.phone, message)} className={`${buttonStyles.primary} w-full print:hidden`}>Send on WhatsApp</WhatsAppButton>
      )}
      <PrintButton />
    </Screen>
  )
}
