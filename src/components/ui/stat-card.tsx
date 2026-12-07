"use client";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const accents = {
  primary: { chip: "bg-primary-soft text-primary ring-primary/15", rail: "from-primary/70 to-primary/0" },
  copper: { chip: "bg-accent-soft text-accent ring-accent/20", rail: "from-accent/70 to-accent/0" },
  green: {
    chip: "bg-emerald-50 text-emerald-600 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20",
    rail: "from-emerald-500/70 to-emerald-500/0",
  },
  amber: {
    chip: "bg-amber-50 text-amber-600 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/20",
    rail: "from-amber-500/70 to-amber-500/0",
  },
  red: {
    chip: "bg-rose-50 text-rose-600 ring-rose-600/15 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-400/20",
    rail: "from-rose-500/70 to-rose-500/0",
  },
  gray: { chip: "bg-surface-2 text-muted ring-border", rail: "from-muted/50 to-muted/0" },
};

export type StatAccent = keyof typeof accents;

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = "primary",
  index = 0,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ReactNode;
  accent?: StatAccent;
  index?: number;
  className?: string;
}) {
  const a = accents[accent];
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className={cn(
        "sheen group relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-card",
        "transition-[box-shadow,border-color] duration-200 hover:border-primary/30 hover:shadow-lift",
        className,
      )}
    >
      <span className={cn("absolute inset-x-0 top-0 h-px bg-gradient-to-r", a.rail)} />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
        <div
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-200",
            "group-hover:-rotate-6 group-hover:scale-110 [&>svg]:h-4 [&>svg]:w-4",
            a.chip,
          )}
        >
          {icon}
        </div>
      </div>
      <p className="relative mt-2.5 truncate text-xl font-semibold leading-tight tracking-tight tabular-nums text-fg sm:text-2xl">
        {value}
      </p>
      {sub && <p className="relative mt-1 text-xs text-muted">{sub}</p>}
    </motion.div>
  );
}
