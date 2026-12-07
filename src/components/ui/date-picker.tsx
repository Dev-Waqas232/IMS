"use client";
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { PopPanel, triggerClass, usePop } from "@/components/ui/pop";
import { cn } from "@/lib/cn";

const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (n: number) => String(n).padStart(2, "0");
const todayParts = () => {
  const d = new Date();
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
};

function parseDay(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}

function parseMonth(v: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(v || "");
  return m ? { y: +m[1], m: +m[2] - 1 } : null;
}

const cellBase =
  "flex h-8 w-9 items-center justify-center rounded-lg text-xs transition-all duration-150 cursor-pointer";

function NavButton({ onClick, children, label }: { onClick: () => void; children: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-primary"
    >
      {children}
    </button>
  );
}

/** Custom day picker — replaces <input type="date">. Value/onChange use YYYY-MM-DD. */
export function DateField({
  value,
  onChange,
  placeholder = "Pick a date",
  clearable,
  disabled,
  align = "left",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  align?: "left" | "right";
  className?: string;
}) {
  const { ref, open, side, setOpen, toggle } = usePop(340);
  const sel = parseDay(value);
  const now = todayParts();
  const [view, setView] = useState({ y: sel?.y ?? now.y, m: sel?.m ?? now.m });

  const shift = (by: number) => {
    const d = new Date(Date.UTC(view.y, view.m + by, 1));
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
  };

  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday-first
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();

  const pick = (d: number) => {
    onChange(`${view.y}-${pad(view.m + 1)}-${pad(d)}`);
    setOpen(false);
  };

  const pretty = sel
    ? `${pad(sel.d)} ${MONTHS[sel.m]} ${sel.y}`
    : null;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        data-open={open}
        aria-disabled={disabled}
        onClick={() => !disabled && toggle()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        }}
        className={cn(triggerClass, disabled && "pointer-events-none opacity-60")}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-primary" />
        <span className={cn("flex-1 truncate text-left tabular-nums", !pretty && "text-muted")}>{pretty ?? placeholder}</span>
        {clearable && value && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              setOpen(false);
            }}
            className="rounded-md p-0.5 text-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <PopPanel open={open} side={side} align={align} className="w-[17.5rem] p-3">
        <div className="mb-2 flex items-center justify-between">
          <NavButton label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </NavButton>
          <p className="text-sm font-semibold text-fg">
            {MONTHS_LONG[view.m]} {view.y}
          </p>
          <NavButton label="Next month" onClick={() => shift(1)}>
            <ChevronRight className="h-4 w-4" />
          </NavButton>
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {WEEK.map((w) => (
            <span key={w} className="flex h-7 w-9 items-center justify-center text-[10px] font-semibold uppercase tracking-wide text-muted">
              {w}
            </span>
          ))}
          {Array.from({ length: lead }).map((_, i) => (
            <span key={`b${i}`} className="h-8 w-9" />
          ))}
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
            const isSel = sel && sel.y === view.y && sel.m === view.m && sel.d === d;
            const isToday = now.y === view.y && now.m === view.m && now.d === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => pick(d)}
                className={cn(
                  cellBase,
                  "tabular-nums",
                  isSel
                    ? "bg-primary font-semibold text-primary-fg shadow-sm"
                    : "text-fg-soft hover:bg-primary-soft hover:text-primary",
                  !isSel && isToday && "font-semibold text-primary ring-1 ring-inset ring-primary/40",
                )}
              >
                {d}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
          <button
            type="button"
            onClick={() => {
              onChange(`${now.y}-${pad(now.m + 1)}-${pad(now.d)}`);
              setView({ y: now.y, m: now.m });
              setOpen(false);
            }}
            className="rounded-lg px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary-soft"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Close
          </button>
        </div>
      </PopPanel>
    </div>
  );
}

/** Custom month picker — replaces <input type="month">. Value/onChange use YYYY-MM. */
export function MonthField({
  value,
  onChange,
  placeholder = "All time",
  disabled,
  align = "left",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  align?: "left" | "right";
  className?: string;
}) {
  const { ref, open, side, setOpen, toggle } = usePop(340);
  const sel = parseMonth(value);
  const now = todayParts();
  const [year, setYear] = useState(sel?.y ?? now.y);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        data-open={open}
        aria-disabled={disabled}
        onClick={() => !disabled && toggle()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        }}
        className={cn(triggerClass, disabled && "pointer-events-none opacity-60")}
      >
        <CalendarRange className="h-4 w-4 shrink-0 text-muted transition-colors group-hover:text-primary" />
        <span className={cn("flex-1 truncate text-left", !sel && "text-muted")}>
          {sel ? `${MONTHS_LONG[sel.m]} ${sel.y}` : placeholder}
        </span>
        {sel ? (
          <button
            type="button"
            aria-label="Clear month"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              setOpen(false);
            }}
            className="rounded-md p-0.5 text-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <ChevronRight className={cn("h-4 w-4 shrink-0 rotate-90 text-muted transition-transform", open && "-rotate-90")} />
        )}
      </div>

      <PopPanel open={open} side={side} align={align} className="w-[15rem] p-3">
        <div className="mb-2 flex items-center justify-between">
          <NavButton label="Previous year" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </NavButton>
          <p className="text-sm font-semibold tabular-nums text-fg">{year}</p>
          <NavButton label="Next year" onClick={() => setYear((y) => y + 1)}>
            <ChevronRight className="h-4 w-4" />
          </NavButton>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {MONTHS.map((m, i) => {
            const isSel = sel?.y === year && sel?.m === i;
            const isNow = now.y === year && now.m === i;
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onChange(`${year}-${pad(i + 1)}`);
                  setOpen(false);
                }}
                className={cn(
                  "h-8 rounded-lg text-xs transition-all duration-150",
                  isSel
                    ? "bg-primary font-semibold text-primary-fg shadow-sm"
                    : "text-fg-soft hover:bg-primary-soft hover:text-primary",
                  !isSel && isNow && "font-semibold text-primary ring-1 ring-inset ring-primary/40",
                )}
              >
                {m}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
          <button
            type="button"
            onClick={() => {
              onChange(`${now.y}-${pad(now.m + 1)}`);
              setOpen(false);
            }}
            className="rounded-lg px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary-soft"
          >
            This month
          </button>
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Clear
          </button>
        </div>
      </PopPanel>
    </div>
  );
}
