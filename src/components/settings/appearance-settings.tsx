"use client";
import { motion } from "framer-motion";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useMounted } from "@/components/theme-toggle";
import { Card, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun, preview: "bg-white border-black/10", bar: "bg-black/5" },
  { value: "dark", label: "Dark", icon: Moon, preview: "bg-[#0e1211] border-[#2a3331]", bar: "bg-[#1d2423]" },
  { value: "system", label: "System", icon: Monitor, preview: "bg-gradient-to-r from-white from-50% to-[#0e1211] to-50% border-black/15", bar: "bg-black/10" },
];

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const current = mounted ? theme : undefined;

  return (
    <Card>
      <CardHeader title="Theme" description="Saved on this device." />
      <div className="grid gap-4 p-5 sm:grid-cols-3">
        {OPTIONS.map(({ value, label, icon: Icon, preview, bar }) => {
          const active = current === value;
          return (
            <button
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                "relative rounded-xl border-2 p-3 text-left transition",
                active ? "border-primary" : "border-border hover:border-muted/50",
              )}
            >
              <div className={cn("mb-3 h-20 rounded-lg border p-2", preview)}>
                <div className={cn("mb-1.5 h-2 w-1/2 rounded", bar)} />
                <div className={cn("h-2 w-3/4 rounded", bar)} />
              </div>
              <span className="flex items-center gap-2 text-sm font-medium text-fg">
                <Icon className="h-4 w-4 text-muted" /> {label}
              </span>
              {active && (
                <motion.span
                  layoutId="theme-check"
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white"
                >
                  <Check className="h-3 w-3" />
                </motion.span>
              )}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
