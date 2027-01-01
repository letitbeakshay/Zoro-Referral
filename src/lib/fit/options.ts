export const LEAD_SOURCES = ["Walk-in", "Social Media", "Phone call", "Website", "Friend or member", "Other"]
export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank transfer"]
export const ACTIVITY_KINDS = { call: "Call", whatsapp: "WhatsApp", visit: "Visit", note: "Note" } as const
export const INTEREST = { high: "High", medium: "Medium", low: "Low" } as const
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
export const GENDERS = { male: "Male", female: "Female", other: "Other" } as const
export const DURATIONS = [
  { days: 30, label: "1 month" },
  { days: 90, label: "3 months" },
  { days: 180, label: "6 months" },
  { days: 365, label: "1 year" },
]

/** "3 months" for the usual lengths, otherwise "146 days". */
export function planLength(days: number): string {
  if (days % 365 === 0) return days === 365 ? "1 year" : `${days / 365} years`
  return DURATIONS.find((option) => option.days === days)?.label ?? `${days} day${days === 1 ? "" : "s"}`
}
