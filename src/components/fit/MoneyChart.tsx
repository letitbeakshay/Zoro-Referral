"use client"
// Bar and hover styling adapted from EvilCharts (MIT, see THIRD_PARTY_NOTICES.md)

import { useRouter } from "next/navigation"
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts"
import type { MonthTotal } from "@/lib/fit/data"
import { formatMonth } from "@/lib/fit/dates"
import { formatMoney, shortMoney } from "@/lib/fit/money"

/** Money received per month. Tapping a bar opens that month. */
export function MoneyChart({ data, selected }: { data: MonthTotal[]; selected: string }) {
  const router = useRouter()
  return (
    <div aria-hidden className="h-56 [&_.recharts-surface]:outline-none">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 224 }}>
        <BarChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          onClick={(state) => {
            const month = data[Number(state.activeTooltipIndex)]?.month
            if (month) router.replace(`/admin/money?month=${month}`, { scroll: false })
          }}
        >
          <defs>
            {[["month-on", 1, 0.72], ["month-off", 0.26, 0.12]].map(([id, top, bottom]) => (
              <linearGradient key={id} id={String(id)} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0d0d0f" stopOpacity={top} />
                <stop offset="100%" stopColor="#0d0d0f" stopOpacity={bottom} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgb(0 0 0 / 0.1)" />
          <XAxis dataKey="month" tickFormatter={(month) => formatMonth(month, true)} tickLine={false} axisLine={false} tickMargin={8} fontSize={12} interval="preserveEnd" />
          <YAxis tickFormatter={(value) => (value ? shortMoney(value) : "0")} tickLine={false} axisLine={false} width={44} tickCount={4} fontSize={12} />
          <Tooltip
            cursor={{ fill: "rgb(0 0 0 / 0.04)", radius: 8 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as MonthTotal | undefined
              if (!active || !row) return null
              return (
                <div className="rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground shadow-lg">
                  <p className="text-white/65">{formatMonth(row.month)}</p>
                  <p className="font-medium tabular-nums">{formatMoney(row.total)}</p>
                </div>
              )
            }}
          />
          <Bar
            dataKey="total"
            maxBarSize={36}
            animationDuration={600}
            className="cursor-pointer"
            shape={(props: BarShapeProps) => (
              <Rectangle {...props} radius={6} fill={`url(#${props.payload?.month === selected ? "month-on" : "month-off"})`} />
            )}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
