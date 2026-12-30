"use client"

import dynamic from "next/dynamic"

/** Loads the chart code after the rest of the page is ready. */
export const LazyMoneyChart = dynamic(() => import("./MoneyChart").then((mod) => mod.MoneyChart), {
  ssr: false,
  loading: () => <div className="h-56" />,
})
