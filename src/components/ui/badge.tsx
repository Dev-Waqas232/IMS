import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Semantic tones. `ink` is the neutral "pending" tone (no blues in this theme). */
export type Tone = "green" | "ink" | "amber" | "red" | "gray" | "primary" | "copper";

const tones: Record<Tone, string> = {
  green:
    "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-400/20",
  ink: "bg-surface-2 text-fg-soft ring-border-strong/60",
  amber:
    "bg-amber-50 text-amber-700 ring-amber-600/25 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-400/25",
  red: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-400/25",
  gray: "bg-surface-2/70 text-muted ring-border",
  primary: "bg-primary-soft text-primary ring-primary/20",
  copper: "bg-accent-soft text-accent ring-accent/25",
};

const dots: Record<Tone, string> = {
  green: "bg-emerald-500",
  ink: "bg-muted",
  amber: "bg-amber-500",
  red: "bg-rose-500",
  gray: "bg-muted/60",
  primary: "bg-primary",
  copper: "bg-accent",
};

export function Badge({
  tone = "gray",
  children,
  dot,
  pulse,
  className,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        "transition-colors duration-150",
        tones[tone],
        className,
      )}
    >
      {dot && (
        <span className="relative flex h-1.5 w-1.5">
          {pulse && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", dots[tone])} />}
          <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dots[tone])} />
        </span>
      )}
      {children}
    </span>
  );
}
