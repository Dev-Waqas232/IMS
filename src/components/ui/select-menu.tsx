"use client";
import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PopPanel, triggerClass, usePop } from "@/components/ui/pop";
import { cn } from "@/lib/cn";

export type SelectOption = {
  value: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  swatch?: string;
};

/**
 * Custom dropdown — replaces the native <select> everywhere.
 * Keyboard: ↑/↓ move, Enter/Space pick, Esc close, type to jump.
 */
export function SelectMenu({
  value,
  onChange,
  options,
  placeholder = "Select…",
  icon,
  label,
  clearable,
  disabled,
  align = "left",
  className,
  panelClassName,
  footer,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: ReactNode;
  label?: string;
  clearable?: boolean;
  disabled?: boolean;
  align?: "left" | "right";
  className?: string;
  panelClassName?: string;
  footer?: ReactNode;
}) {
  const { ref, open, side, setOpen } = usePop(300);
  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef("");

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor, open]);

  /** Opening highlights the current value (no setState inside an effect). */
  const openMenu = () => {
    setCursor(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) {
      e.preventDefault();
      openMenu();
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => (c + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (c - 1 + options.length) % options.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[cursor]) pick(options[cursor].value);
    } else if (e.key === "Home") {
      setCursor(0);
    } else if (e.key === "End") {
      setCursor(options.length - 1);
    } else if (e.key.length === 1) {
      typed.current += e.key.toLowerCase();
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current));
      if (i >= 0) setCursor(i);
      window.setTimeout(() => (typed.current = ""), 600);
    }
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-disabled={disabled}
        data-open={open}
        onClick={() => !disabled && (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(triggerClass, disabled && "pointer-events-none opacity-60")}
      >
        {icon && (
          <span className="shrink-0 text-muted transition-colors group-hover:text-primary [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        )}
        <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
          {label && <span className="shrink-0 text-xs font-medium text-muted">{label}</span>}
          {selected?.swatch && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: selected.swatch }} />}
          <span className={cn("truncate", !selected && "text-muted")}>{selected?.label ?? placeholder}</span>
        </span>
        {clearable && value ? (
          <button
            type="button"
            aria-label="Clear"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              setOpen(false);
            }}
            className="rounded-md p-0.5 text-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-hover:text-fg",
            open && "rotate-180 text-primary",
          )}
        />
      </div>

      <PopPanel open={open} side={side} align={align} className={cn("w-[max(100%,12rem)]", panelClassName)}>
        <div ref={listRef} role="listbox" className="scrollbar-thin max-h-72 overflow-y-auto">
          {options.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted">Nothing to show</p>}
          {options.map((o, i) => {
            const active = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                data-i={i}
                role="option"
                aria-selected={active}
                onMouseEnter={() => setCursor(i)}
                onClick={() => pick(o.value)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors",
                  i === cursor ? "bg-surface-2 text-fg" : "text-fg-soft",
                  active && "font-medium text-primary",
                )}
              >
                {o.swatch && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: o.swatch }} />}
                {o.icon && <span className="shrink-0 text-muted [&>svg]:h-4 [&>svg]:w-4">{o.icon}</span>}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="shrink-0 text-xs tabular-nums text-muted">{o.hint}</span>}
                {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
        {footer && <div className="mt-1 border-t border-border pt-1">{footer}</div>}
      </PopPanel>
    </div>
  );
}
