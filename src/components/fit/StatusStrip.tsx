/**
 * Keeps the area behind the phone's clock dark in the home-screen app, in the
 * colour every header starts with. The strip has no height in a browser tab.
 */
export function StatusStrip() {
  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-[#333337] print:hidden" />
      {/* The page behind is dark for the clock area; this keeps the bottom light on short pages. */}
      <div aria-hidden className="fixed inset-x-0 top-1/2 -bottom-24 -z-10 bg-background print:hidden" />
    </>
  )
}
