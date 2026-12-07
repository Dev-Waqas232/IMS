import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-16 text-center", className)}>
      <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary ring-1 ring-inset ring-primary/15 [&>svg]:h-6 [&>svg]:w-6">
        <span className="absolute inset-0 rounded-2xl bg-primary/5 blur-md" />
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Avatar({
  name,
  src,
  size = 36,
  className,
}: {
  name: string;
  src?: string;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.36) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} style={style} className={cn("shrink-0 rounded-xl object-cover", className)} />;
  }
  return (
    <div
      style={style}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent font-semibold text-white shadow-sm ring-1 ring-inset ring-white/15",
        className,
      )}
    >
      {initials(name) || "?"}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  icon,
  actions,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary ring-1 ring-inset ring-primary/15 [&>svg]:h-5 [&>svg]:w-5">
            {icon}
          </span>
        )}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Table row chrome: subtle hover tint plus a teal rail on the left edge. */
export const rowClass =
  "group/row relative transition-colors duration-150 hover:bg-primary-soft/40 " +
  "[&>td:first-child]:before:absolute [&>td:first-child]:before:inset-y-0 [&>td:first-child]:before:left-0 " +
  "[&>td:first-child]:before:w-[3px] [&>td:first-child]:before:scale-y-0 [&>td:first-child]:before:bg-primary " +
  "[&>td:first-child]:before:transition-transform [&>td:first-child]:before:duration-200 " +
  "group-hover/row:[&>td:first-child]:before:scale-y-100 hover:[&>td:first-child]:before:scale-y-100";

export function Table({ children, className, minWidth = 640 }: { children: ReactNode; className?: string; minWidth?: number }) {
  return (
    <div className={cn("scrollbar-thin overflow-x-auto", className)}>
      <table style={{ minWidth }} className="w-full border-separate border-spacing-0 text-left text-sm">
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  icon,
  className,
  align = "left",
}: {
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  return (
    <th
      className={cn(
        "sticky top-0 z-10 whitespace-nowrap border-b border-border bg-surface-2/80 px-4 py-2.5 backdrop-blur",
        "text-[11px] font-semibold uppercase tracking-[0.07em] text-muted",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center gap-1.5",
          align === "right" && "w-full justify-end",
          align === "center" && "w-full justify-center",
        )}
      >
        {icon && <span className="text-muted/70 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
        {children}
      </span>
    </th>
  );
}

export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn("relative border-b border-border px-4 py-3 align-middle text-fg", className)}>
      {children}
    </td>
  );
}
