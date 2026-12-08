/** Client-safe billing helpers (no DB access). */
import { diffDays } from "@/lib/dates";

export type InvoiceStoredStatus = "unpaid" | "partial" | "paid" | "void";
export type InvoiceDisplayStatus = "paid" | "pending" | "due_soon" | "overdue" | "void";

export type DisplayStatusInfo = {
  status: InvoiceDisplayStatus;
  label: string;
  detail: string;
  tone: "green" | "ink" | "amber" | "red" | "gray";
  daysLeft: number | null;
};

/** Date of the most recent payment, or null when nothing has been paid. */
export function lastPaymentDate(payments: { date: string | Date }[]): string | null {
  if (!payments.length) return null;
  return payments.reduce((latest, p) => {
    const d = new Date(p.date).toISOString();
    return d > latest ? d : latest;
  }, new Date(payments[0].date).toISOString());
}

/** Invoice statuses that still owe money. */
export const OPEN_INVOICE_STATUSES = ["unpaid", "partial"] as const;

export type CutoffInvoice = {
  status: InvoiceStoredStatus;
  dueDate: Date | string;
  amount: number;
  amountPaid: number;
};

/**
 * The one cutoff rule in the system: an invoice's due date has arrived and it
 * still owes money. There is no grace period, so this is true from the billing
 * day itself.
 *
 * Everything that reacts to a lapsed payment reads from here — `suspendUnpaid()`
 * cuts service off, and the subscriber list paints the name red — so service and
 * the UI can never disagree about who has lapsed.
 */
export function isPastCutoff(inv: CutoffInvoice, today: Date): boolean {
  if (inv.status === "void" || inv.status === "paid") return false;
  if (inv.amountPaid >= inv.amount) return false;
  return diffDays(today, new Date(inv.dueDate)) <= 0;
}

/**
 * `isPastCutoff` as a Mongo filter, for the queries that cannot run JavaScript
 * per document. Kept beside the predicate, and tested against it, so the two
 * stay in step.
 */
export function cutoffInvoiceFilter(today: Date) {
  return { status: { $in: [...OPEN_INVOICE_STATUSES] }, dueDate: { $lte: today } };
}

export function getInvoiceDisplayStatus(
  inv: { status: InvoiceStoredStatus; dueDate: Date | string; amount: number; amountPaid: number },
  today: Date,
  warningDays = 3,
): DisplayStatusInfo {
  if (inv.status === "void") {
    return { status: "void", label: "Void", detail: "Cancelled", tone: "gray", daysLeft: null };
  }
  if (inv.status === "paid" || inv.amountPaid >= inv.amount) {
    return { status: "paid", label: "Paid", detail: "Settled", tone: "green", daysLeft: null };
  }
  const daysLeft = diffDays(today, new Date(inv.dueDate));
  const partial = inv.amountPaid > 0 ? " · Partial" : "";
  if (daysLeft < 0) {
    const late = -daysLeft;
    return {
      status: "overdue",
      label: "Overdue",
      detail: `Pending${partial} · ${late} day${late === 1 ? "" : "s"} late`,
      tone: "red",
      daysLeft,
    };
  }
  if (daysLeft <= warningDays) {
    return {
      status: "due_soon",
      label: daysLeft === 0 ? "Due today" : `Due in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`,
      detail: `Payment due soon${partial}`,
      tone: "amber",
      daysLeft,
    };
  }
  return {
    status: "pending",
    label: "Pending",
    detail: `Due in ${daysLeft} days${partial}`,
    tone: "ink",
    daysLeft,
  };
}

export type ChargeAllocation = { charge: string; amount: number };

/**
 * Shares `extra` out over the charges an admin picked, in the order they picked
 * them, never handing out more than there is. Whatever is left over is the
 * amount that becomes credit.
 *
 * Shared by the payment modal (to preview the split) and the payment route (to
 * apply it), so what the admin is shown is exactly what is recorded.
 */
export function capAllocations(
  extra: number,
  allocations: ChargeAllocation[],
): { capped: ChargeAllocation[]; leftover: number } {
  let spare = Math.max(0, extra);
  const capped: ChargeAllocation[] = [];
  for (const a of allocations) {
    const take = Math.min(Math.max(a.amount, 0), spare);
    if (take > 0) capped.push({ charge: a.charge, amount: take });
    spare -= take;
    if (spare <= 0) break;
  }
  return { capped, leftover: spare };
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  bank: "Bank transfer",
  card: "Card",
  mobile_wallet: "Mobile wallet",
  other: "Other",
  credit: "From credit",
};
