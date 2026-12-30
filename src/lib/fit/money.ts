const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 })
const short = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 })

export function formatMoney(amount: number | { toString(): string }): string {
  return rupees.format(Number(amount))
}

/** For tight spaces: 22991 becomes 23K. */
export function shortMoney(amount: number): string {
  return amount < 1000 ? rupees.format(amount) : short.format(amount)
}
