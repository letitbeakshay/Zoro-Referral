"use client"

import { Download } from "lucide-react"
import { buttonStyles } from "./ui"

/** Hidden in the home-screen app, where phones can't print; the member's link can. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={`${buttonStyles.soft} w-full print:hidden [@media(display-mode:standalone)]:hidden`}>
      <Download className="size-4.5" /> Save as PDF
    </button>
  )
}
