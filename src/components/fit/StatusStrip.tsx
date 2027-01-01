/**
 * Fills the area behind the phone's clock in the home-screen app, in the colour
 * the Home header starts with. It has no height in a normal browser tab.
 */
export function StatusStrip() {
  return <div aria-hidden className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-[#333337] print:hidden" />
}
