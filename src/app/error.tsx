"use client"

import { LoadError } from "@/components/fit/LoadError"

/** Catches what admin/error.tsx can't: the sign-in check and menu around every screen. */
export default function AppError() {
  return <LoadError onRetry={() => window.location.reload()} />
}
