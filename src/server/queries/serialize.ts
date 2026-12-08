import type { ChargeDTO, InvoiceDTO } from "@/types";

const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : "");

type LeanInvoice = {
  _id: unknown;
  number: string;
  subscriber: unknown;
  planName: string;
  amount: number;
  amountPaid?: number | null;
  periodStart: Date;
  periodEnd: Date;
  issueDate: Date;
  dueDate: Date;
  status?: string | null;
  payments?: Array<{
    _id?: unknown;
    amount: number;
    method?: string | null;
    date: Date;
    reference?: string | null;
    note?: string | null;
  }>;
  voidReason?: string | null;
};

export function toInvoiceDTO(inv: LeanInvoice): InvoiceDTO {
  const sub = inv.subscriber as { _id?: unknown; name?: string; phone?: string } | null;
  const populated = sub && typeof sub === "object" && "name" in sub;
  const amountPaid = inv.amountPaid ?? 0;
  const status = (inv.status ?? "unpaid") as InvoiceDTO["status"];
  return {
    id: String(inv._id),
    number: inv.number,
    subscriber: populated
      ? { id: String(sub!._id), name: sub!.name ?? "", phone: sub!.phone ?? "" }
      : null,
    planName: inv.planName,
    amount: inv.amount,
    amountPaid,
    balance: status === "void" ? 0 : Math.max(0, inv.amount - amountPaid),
    periodStart: iso(inv.periodStart),
    periodEnd: iso(inv.periodEnd),
    issueDate: iso(inv.issueDate),
    dueDate: iso(inv.dueDate),
    status,
    payments: (inv.payments ?? []).map((p) => ({
      id: String(p._id),
      amount: p.amount,
      method: p.method ?? "cash",
      date: iso(p.date),
      reference: p.reference ?? "",
      note: p.note ?? "",
    })),
    voidReason: inv.voidReason ?? "",
  };
}

type LeanCharge = {
  _id: unknown;
  subscriber: unknown;
  title: string;
  note?: string | null;
  amount: number;
  amountPaid?: number | null;
  date: Date;
  status?: string | null;
  payments?: LeanInvoice["payments"];
  costAmount?: number | null;
  voidReason?: string | null;
  createdAt?: Date;
};

export function toChargeDTO(c: LeanCharge): ChargeDTO {
  const sub = c.subscriber as { _id?: unknown; name?: string; phone?: string } | null;
  const populated = sub && typeof sub === "object" && "name" in sub;
  const amountPaid = c.amountPaid ?? 0;
  const status = (c.status ?? "unpaid") as ChargeDTO["status"];
  return {
    id: String(c._id),
    subscriber: populated
      ? { id: String(sub!._id), name: sub!.name ?? "", phone: sub!.phone ?? "" }
      : null,
    title: c.title,
    note: c.note ?? "",
    amount: c.amount,
    amountPaid,
    balance: status === "void" ? 0 : Math.max(0, c.amount - amountPaid),
    date: iso(c.date),
    status,
    payments: (c.payments ?? []).map((p) => ({
      id: String(p._id),
      amount: p.amount,
      method: p.method ?? "cash",
      date: iso(p.date),
      reference: p.reference ?? "",
      note: p.note ?? "",
    })),
    costAmount: c.costAmount ?? 0,
    voidReason: c.voidReason ?? "",
    createdAt: iso(c.createdAt),
  };
}

export { iso };
