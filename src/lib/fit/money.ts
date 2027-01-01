// The ₹ is added here because Safari puts a space after it and the server
// doesn't. Text that differs makes React rebuild the whole page as it opens.
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 })

const rupees = (format: Intl.NumberFormat, amount: number) => `${amount < 0 ? "-" : ""}₹${format.format(Math.abs(amount))}`

export function formatMoney(amount: number | { toString(): string }): string {
  return rupees(number, Number(amount))
}

/** For tight spaces: 22991 becomes 23K. */
export function shortMoney(amount: number): string {
  return rupees(amount < 1000 ? number : compact, amount)
}
