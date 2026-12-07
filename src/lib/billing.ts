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

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  bank: "Bank transfer",
  card: "Card",
  mobile_wallet: "Mobile wallet",
  other: "Other",
  credit: "From credit",
};
