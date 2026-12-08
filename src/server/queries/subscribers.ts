import { Types, type QueryFilter } from "mongoose";
import { connectDB } from "@/lib/db";
import { isObjectId } from "@/lib/http";
import { OPEN_INVOICE_STATUSES } from "@/lib/billing";
import { Invoice } from "@/models/Invoice";
import { Subscriber, type SubscriberDoc } from "@/models/Subscriber";
import type { ChargeDTO, CreditEntryDTO, InvoiceDTO, Paginated, SubscriberDTO } from "@/types";
import { chargeBalancesFor, chargesForSubscriber, openChargesForMany } from "@/server/queries/charges";
import { iso, toInvoiceDTO } from "@/server/queries/serialize";

const PAGE_SIZE = 12;

type LeanSub = SubscriberDoc & { _id: Types.ObjectId; createdAt?: Date };

function toDTO(
  s: LeanSub,
  balance = 0,
  openInvoice: InvoiceDTO | null = null,
  chargeBalance = 0,
  openCharges: ChargeDTO[] = [],
): SubscriberDTO {
  const plan = s.plan as unknown as { _id: unknown; name: string; price: number } | null;
  return {
    id: String(s._id),
    name: s.name,
    email: s.email ?? "",
    phone: s.phone,
    cnic: s.cnic ?? "",
    address: s.address ?? "",
    area: s.area ?? "",
    connectionId: s.connectionId ?? "",
    plan: plan && typeof plan === "object" && "name" in plan
      ? { id: String(plan._id), name: plan.name, price: plan.price }
      : null,
    status: s.status as SubscriberDTO["status"],
    startDate: iso(s.startDate),
    anchorDay: s.anchorDay,
    nextBillingDate: iso(s.nextBillingDate),
    notes: s.notes ?? "",
    balance,
    credit: s.credit ?? 0,
    chargeBalance,
    openCharges,
    openInvoice,
    createdAt: iso(s.createdAt),
  };
}

async function balancesFor(ids: Types.ObjectId[]) {
  if (!ids.length) return new Map<string, number>();
  const rows = await Invoice.aggregate<{ _id: Types.ObjectId; balance: number }>([
    { $match: { subscriber: { $in: ids }, status: { $in: [...OPEN_INVOICE_STATUSES] } } },
    { $group: { _id: "$subscriber", balance: { $sum: { $subtract: ["$amount", "$amountPaid"] } } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.balance]));
}

/** Oldest still-open invoice per subscriber, for the row-level "Record payment" action. */
async function openInvoicesFor(ids: Types.ObjectId[]) {
  const map = new Map<string, InvoiceDTO>();
  if (!ids.length) return map;
  const rows = await Invoice.find({ subscriber: { $in: ids }, status: { $in: [...OPEN_INVOICE_STATUSES] } })
    .sort({ periodStart: 1 })
    .lean();
  for (const r of rows) {
    const key = String(r.subscriber);
    if (!map.has(key)) map.set(key, toInvoiceDTO(r));
  }
  return map;
}

export async function listSubscribers(params: {
  q?: string;
  status?: string;
  plan?: string;
  page?: number;
}): Promise<Paginated<SubscriberDTO>> {
  await connectDB();
  const filter: QueryFilter<SubscriberDoc> = {};
  if (params.status && ["active", "suspended", "inactive"].includes(params.status)) {
    filter.status = params.status as SubscriberDoc["status"];
  }
  if (params.plan && isObjectId(params.plan)) filter.plan = new Types.ObjectId(params.plan);
  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }, { connectionId: rx }, { area: rx }, { cnic: rx }];
  }
  const page = Math.max(1, params.page ?? 1);
  const [items, total] = await Promise.all([
    Subscriber.find(filter)
      .populate("plan", "name price")
      // Alphabetical, case- and accent-insensitive (strength 1), so "ahmed" and
      // "Ahmed" sort together instead of uppercase-first byte order.
      .collation({ locale: "en", strength: 1 })
      .sort({ name: 1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean<LeanSub[]>(),
    Subscriber.countDocuments(filter),
  ]);
  const ids = items.map((i) => i._id);
  const [balances, chargeBalances, openInvoices, openCharges] = await Promise.all([
    balancesFor(ids),
    chargeBalancesFor(ids),
    openInvoicesFor(ids),
    openChargesForMany(ids),
  ]);
  return {
    // Outstanding is everything the customer owes: subscription invoices plus
    // any one-off charges still open.
    items: items.map((s) =>
      toDTO(
        s,
        (balances.get(String(s._id)) ?? 0) + (chargeBalances.get(String(s._id)) ?? 0),
        openInvoices.get(String(s._id)) ?? null,
        chargeBalances.get(String(s._id)) ?? 0,
        openCharges.get(String(s._id)) ?? [],
      ),
    ),
    total,
    page,
    pageSize: PAGE_SIZE,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getSubscriber(id: string): Promise<{
  subscriber: SubscriberDTO;
  invoices: InvoiceDTO[];
  creditEntries: CreditEntryDTO[];
  charges: ChargeDTO[];
  totals: { billed: number; paid: number; balance: number; charges: number };
} | null> {
  if (!isObjectId(id)) return null;
  await connectDB();
  const sub = await Subscriber.findById(id).populate("plan", "name price").lean<LeanSub>();
  if (!sub) return null;
  const invoices = await Invoice.find({ subscriber: sub._id }).sort({ periodStart: -1 }).lean();
  const dtos = invoices.map((i) => toInvoiceDTO(i));
  const live = dtos.filter((i) => i.status !== "void");
  const charges = await chargesForSubscriber(sub._id);
  const chargeBalance = charges.reduce((a, c) => a + c.balance, 0);
  const totals = {
    billed: live.reduce((a, i) => a + i.amount, 0),
    paid: live.reduce((a, i) => a + i.amountPaid, 0),
    balance: live.reduce((a, i) => a + i.balance, 0) + chargeBalance,
    charges: chargeBalance,
  };
  const creditEntries: CreditEntryDTO[] = [...(sub.creditEntries ?? [])]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((e) => ({
      id: String((e as { _id?: unknown })._id ?? ""),
      amount: e.amount,
      kind: e.kind as CreditEntryDTO["kind"],
      date: iso(e.date),
      method: e.method ?? "cash",
      reference: e.reference ?? "",
      note: e.note ?? "",
      invoiceNumber: e.invoiceNumber ?? "",
    }));

  return {
    subscriber: toDTO(
      sub,
      totals.balance,
      null,
      chargeBalance,
      charges.filter((c) => c.balance > 0),
    ),
    invoices: dtos,
    creditEntries,
    charges,
    totals,
  };
}

export async function subscriberCounts() {
  await connectDB();
  const rows = await Subscriber.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const m = Object.fromEntries(rows.map((r) => [r._id, r.count])) as Record<string, number>;
  return {
    active: m.active ?? 0,
    suspended: m.suspended ?? 0,
    inactive: m.inactive ?? 0,
    total: (m.active ?? 0) + (m.suspended ?? 0) + (m.inactive ?? 0),
  };
}
