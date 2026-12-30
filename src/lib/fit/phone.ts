/**
 * Stores Indian mobiles as 10 digits, the format the referral pages already
 * use, and anything else as +<country><number>. Returns null if unusable.
 */
export function normalizePhone(input: string): string | null {
  const international = input.trim().startsWith("+")
  let digits = input.replace(/\D/g, "")
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1)
  if (/^[6-9]\d{9}$/.test(digits)) return digits
  if (international && /^[1-9]\d{7,14}$/.test(digits)) return `+${digits}`
  return null
}

function withCountryCode(phone: string): string {
  return phone.startsWith("+") ? phone.slice(1) : `91${phone}`
}

export function displayPhone(phone: string): string {
  return /^\d{10}$/.test(phone) ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone
}

export function telLink(phone: string): string {
  return `tel:+${withCountryCode(phone)}`
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${withCountryCode(phone)}?text=${encodeURIComponent(message)}`
}
