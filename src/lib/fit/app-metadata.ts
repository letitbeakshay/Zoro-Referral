import type { Metadata, Viewport } from "next"

/**
 * Makes "Add to Home Screen" open the staff app full screen, without browser bars.
 * Used by the staff pages and login only, so the public referral pages stay web pages.
 */
export const appMetadata: Metadata = {
  title: { template: "%s | Zoro Fit", default: "Zoro Fit" },
  description: "Leads, members, renewals and payments for your gym.",
  applicationName: "Zoro Fit",
  manifest: "/app.webmanifest",
  appleWebApp: { capable: true, title: "Zoro Fit", statusBarStyle: "black-translucent" },
  icons: { icon: "/favicon.ico", apple: "/app-icon-180.png" },
  // Safari only learned the standard name for this recently.
  other: { "apple-mobile-web-app-capable": "yes" },
}

export const appViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#333337", // the top of the Home header, so the clock area matches it
}
