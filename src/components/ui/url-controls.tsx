"use client";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { MonthField } from "@/components/ui/date-picker";
import { SelectMenu, type SelectOption } from "@/components/ui/select-menu";
import { cn } from "@/lib/cn";

/** Updates URL search params (server components re-render with new data). */
export function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (resetPage && !("page" in patch)) next.delete("page");
    const qs = next.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return { update, params, pending };
}

/**
 * One seamless control strip: segments sit flush against each other, separated
 * by hairlines instead of gaps. Children are stripped of their own chrome.
 */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useQueryUpdater();
  return (
    <div
      className={cn(
        "relative flex w-full flex-col rounded-xl border border-border bg-surface shadow-card",
        "[&>*:first-child]:rounded-t-xl [&>*:last-child]:rounded-b-xl sm:[&>*:first-child]:rounded-l-xl sm:[&>*:first-child]:rounded-tr-none sm:[&>*:last-child]:rounded-r-xl sm:[&>*:last-child]:rounded-bl-none",
        "divide-y divide-border sm:flex-row sm:items-stretch sm:divide-x sm:divide-y-0",
        "[&_[role=button]]:h-11 [&_[role=button]]:rounded-none [&_[role=button]]:border-0 [&_[role=button]]:bg-transparent",
        "[&_[role=button]]:focus-visible:ring-0 [&_[role=button]]:data-[open=true]:bg-surface-2 [&_[role=button]]:data-[open=true]:ring-0",
        "[&_input]:h-11 [&_input]:rounded-none [&_input]:border-0 [&_input]:bg-transparent",
        "[&_input]:focus:ring-0 [&_input]:focus:border-0",
        className,
      )}
    >
      {children}
      <div className="hidden shrink-0 items-center px-3 sm:flex">
        {pending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        ) : (
          <SlidersHorizontal className="h-3.5 w-3.5 text-muted/60" />
        )}
      </div>
    </div>
  );
}

export function SearchBox({
  placeholder = "Search…",
  param = "q",
  className,
}: {
  placeholder?: string;
  param?: string;
  className?: string;
}) {
  const { update, params } = useQueryUpdater();
  const current = params.get(param) ?? "";
  const [value, setValue] = useState(current);

  useEffect(() => {
    if (value === current) return;
    const t = setTimeout(() => update({ [param]: value.trim() || null }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={cn("group relative flex min-w-0 flex-[1.4] items-center sm:min-w-[9rem]", className)}>
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted transition-colors group-focus-within:text-primary" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full min-w-0 bg-transparent pl-9 pr-9 text-sm text-fg placeholder:text-muted/70 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setValue("")}
          className="absolute right-2.5 rounded-md p-1 text-muted transition hover:bg-surface-2 hover:text-fg"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function FilterSelect({
  param,
  options,
  allLabel = "All",
  icon,
  className,
}: {
  param: string;
  options: SelectOption[];
  allLabel?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const { update, params } = useQueryUpdater();
  return (
    <SelectMenu
      className={cn("min-w-0 sm:w-auto sm:min-w-[8.5rem] sm:flex-1", className)}
      icon={icon}
      value={params.get(param) ?? ""}
      onChange={(v) => update({ [param]: v || null })}
      placeholder={allLabel}
      options={[{ value: "", label: allLabel }, ...options]}
    />
  );
}

export function MonthFilter({ param = "month", className }: { param?: string; className?: string }) {
  const { update, params } = useQueryUpdater();
  return (
    <MonthField
      className={cn("min-w-0 sm:w-auto sm:min-w-[8.5rem] sm:flex-1", className)}
      value={params.get(param) ?? ""}
      onChange={(v) => update({ [param]: v || null })}
      placeholder="All time"
    />
  );
}

export function Pagination({
  page,
  pages,
  total,
  label = "results",
}: {
  page: number;
  pages: number;
  total: number;
  label?: string;
}) {
  const { update } = useQueryUpdater();
  if (total === 0) return null;
  const btn =
    "flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-all " +
    "hover:border-primary hover:bg-primary-soft hover:text-primary disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted">
      <span className="tabular-nums">
        <span className="font-medium text-fg">{total}</span> {label} · page {page} of {pages}
      </span>
      <div className="flex items-center gap-1.5">
        <button className={btn} disabled={page <= 1} onClick={() => update({ page: String(page - 1) }, false)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button className={btn} disabled={page >= pages} onClick={() => update({ page: String(page + 1) }, false)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Segmented tab strip with an animated active pill. */
export function Tabs({
  param,
  tabs,
  defaultValue,
  className,
}: {
  param: string;
  tabs: { value: string; label: string; count?: number; icon?: ReactNode }[];
  defaultValue: string;
  className?: string;
}) {
  const { update, params } = useQueryUpdater();
  const active = params.get(param) ?? defaultValue;
  return (
    <div className={cn("scrollbar-thin flex gap-0.5 overflow-x-auto rounded-xl border border-border bg-surface-2/70 p-1", className)}>
      {tabs.map((t) => {
        const isActive = t.value === active;
        return (
          <button
            key={t.value}
            onClick={() => update({ [param]: t.value === defaultValue ? null : t.value })}
            className={cn(
              "relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150",
              isActive ? "text-primary" : "text-muted hover:text-fg",
            )}
          >
            {isActive && (
              <motion.span
                layoutId={`tabs-${param}`}
                className="absolute inset-0 rounded-lg border border-border bg-surface shadow-sm"
                transition={{ type: "spring", stiffness: 480, damping: 38 }}
              />
            )}
            {t.icon && <span className="relative [&>svg]:h-3.5 [&>svg]:w-3.5">{t.icon}</span>}
            <span className="relative">{t.label}</span>
            {typeof t.count === "number" && (
              <span
                className={cn(
                  "relative rounded-full px-1.5 text-[11px] tabular-nums transition-colors",
                  isActive ? "bg-primary-soft text-primary" : "bg-surface-3/70 text-muted",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
