"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Click-outside + Escape handling for a locally anchored popover. */
export function usePop<T extends HTMLElement = HTMLDivElement>(estimatedPanelHeight = 300) {
  const ref = useRef<T>(null);
  const [open, setRawOpen] = useState(false);
  const [side, setSide] = useState<"top" | "bottom">("bottom");

  /** Flip the panel above the trigger when there isn't room below. */
  const setOpen = useCallback(
    (next: boolean) => {
      if (next) {
        const rect = ref.current?.getBoundingClientRect();
        if (rect) {
          const below = window.innerHeight - rect.bottom;
          setSide(below < estimatedPanelHeight && rect.top > below ? "top" : "bottom");
        }
      }
      setRawOpen(next);
    },
    [estimatedPanelHeight],
  );

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setRawOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setRawOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { ref, open, side, setOpen, toggle: () => setOpen(!open) };
}

export function PopPanel({
  open,
  children,
  className,
  align = "left",
  side = "bottom",
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  align?: "left" | "right";
  side?: "top" | "bottom";
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: side === "top" ? 6 : -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.98 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            "absolute z-40 rounded-2xl border border-border bg-surface p-1.5 shadow-lift",
            side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
            align === "right" ? "right-0" : "left-0",
            side === "top"
              ? align === "right"
                ? "origin-bottom-right"
                : "origin-bottom-left"
              : align === "right"
                ? "origin-top-right"
                : "origin-top-left",
            className,
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shared trigger styling for every custom control (select, date, month). */
export const triggerClass =
  "group flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm " +
  "text-fg transition-all duration-150 hover:border-border-strong hover:bg-surface-2/60 " +
  "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-ring " +
  "data-[open=true]:border-primary data-[open=true]:ring-4 data-[open=true]:ring-ring";
