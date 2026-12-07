"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatCompact, formatMonth, formatMoney } from "@/lib/format";
import type { MonthPoint } from "@/types";

const SERIES = [
  { key: "billed", label: "Billed", className: "bg-accent/40 dark:bg-accent/45" },
  { key: "collected", label: "Collected", className: "bg-primary" },
  { key: "expenses", label: "Expenses", className: "bg-rose-400 dark:bg-rose-500/80" },
] as const;

export function RevenueChart({
  data,
  currency,
  height = 240,
  series = ["billed", "collected", "expenses"],
}: {
  data: MonthPoint[];
  currency: string;
  height?: number;
  series?: ("billed" | "collected" | "expenses")[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const active = SERIES.filter((s) => series.includes(s.key));
  const max = Math.max(1, ...data.flatMap((d) => active.map((s) => d[s.key])));
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-muted">
        {active.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-sm", s.className)} /> {s.label}
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="flex flex-col justify-between pb-6 text-right text-[10px] text-muted" style={{ height }}>
          {ticks.map((t) => (
            <span key={t}>{formatCompact(max * t)}</span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height: height - 24 }}>
            {ticks.map((t) => (
              <div key={t} className="border-t border-dashed border-border" />
            ))}
          </div>
          <div className="relative flex items-end gap-1 sm:gap-2" style={{ height }}>
            {data.map((d, i) => (
              <div
                key={d.month}
                className="relative flex h-full flex-1 flex-col justify-end"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                <div className={cn("flex flex-1 items-end justify-center gap-[2px] rounded-md pb-0 transition-colors", hover === i && "bg-surface-2/70")} style={{ marginBottom: 24 }}>
                  {active.map((s, si) => (
                    <motion.div
                      key={s.key}
                      className={cn("w-full max-w-3 rounded-t-[3px]", s.className)}
                      initial={{ height: 0 }}
                      animate={{ height: `${(d[s.key] / max) * 100}%` }}
                      transition={{ duration: 0.6, delay: i * 0.03 + si * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    />
                  ))}
                </div>
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-muted">
                  {formatMonth(d.month).split(" ")[0]}
                </span>
                <AnimatePresence>
                  {hover === i && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.12 }}
                      className={cn(
                        "pointer-events-none absolute bottom-full z-10 mb-1 w-44 rounded-xl border border-border bg-surface p-3 text-xs shadow-xl",
                        i > data.length / 2 ? "right-0" : "left-0",
                      )}
                    >
                      <p className="mb-1.5 font-semibold text-fg">{formatMonth(d.month)}</p>
                      {active.map((s) => (
                        <p key={s.key} className="flex justify-between gap-2 text-muted">
                          <span className="flex items-center gap-1.5">
                            <span className={cn("h-2 w-2 rounded-sm", s.className)} />
                            {s.label}
                          </span>
                          <span className="tabular-nums text-fg">{formatMoney(d[s.key], currency)}</span>
                        </p>
                      ))}
                      <p className="mt-1.5 flex justify-between border-t border-border pt-1.5 font-medium">
                        <span className="text-muted">Profit</span>
                        <span className={d.profit < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}>{formatMoney(d.profit, currency)}</span>
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
