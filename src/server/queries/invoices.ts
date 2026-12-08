import { type QueryFilter, Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { OPEN_INVOICE_STATUSES } from "@/lib/billing";
import { addDays, addMonths, startOfMonth, todayUTC } from "@/lib/dates";
import { Invoice, type InvoiceDoc } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import type { InvoiceDTO, Paginated } from "@/types";
import { getCompany } from "@/server/queries/company";
import { toInvoiceDTO } from "@/server/queries/serialize";

const PAGE_SIZE = 15;
const OPEN = [...OPEN_INVOICE_STATUSES];

export const INVOICE_TABS = ["all", "outstanding", "pending", "due_soon", "overdue", "paid", "void"] as const;
export type InvoiceTab = (typeof INVOICE_TABS)[number];

function tabFilter(tab: InvoiceTab, today: Date, warningDays: number): QueryFilter<InvoiceDoc> {
  const warnEdge = addDays(today, warningDays);
  switch (tab) {
    case "outstanding":
      return { status: { $in: OPEN } };
    case "pending":
      return { status: { $in: OPEN }, dueDate: { $gt: warnEdge } };
    case "due_soon":
      return { status: { $in: OPEN }, dueDate: { $gte: today, $lte: warnEdge } };
    case "overdue":
      return { status: { $in: OPEN }, dueDate: { $lt: today } };
    case "paid":
      return { status: "paid" };
    case "void":
      return { status: "void" };
    default:
      return {};
  }
}

export async function listInvoices(params: {
  tab?: string;
  q?: string;
  month?: string;
  page?: number;
}): Promise<Paginated<InvoiceDTO>> {
  await connectDB();
  const company = await getCompany();
  const today = todayUTC();
  const tab = (INVOICE_TABS as readonly string[]).includes(params.tab ?? "")
    ? (params.tab as InvoiceTab)
    : "all";
  const filter: QueryFilter<InvoiceDoc> = tabFilter(tab, today, company.warningDays ?? 3);

  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const start = new Date(`${params.month}-01T00:00:00.000Z`);
    filter.issueDate = { $gte: start, $lt: addMonths(start, 1) };
  }
  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const subs = await Subscriber.find({ $or: [{ name: rx }, { phone: rx }, { connectionId: rx }] }, { _id: 1 }).lean();
    filter.$or = [{ number: rx }, { planName: rx }, { subscriber: { $in: subs.map((s) => s._id) } }];
  }

  const sort: Record<string, 1 | -1> =
    tab === "overdue" || tab === "due_soon" || tab === "pending" || tab === "outstanding"
      ? { dueDate: 1 }
      : { issueDate: -1, number: -1 };

  const page = Math.max(1, params.page ?? 1);
  const [items, total] = await Promise.all([
    Invoice.find(filter)
      .populate("subscriber", "name phone")
      .sort(sort)
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Invoice.countDocuments(filter),
  ]);
  return {
    items: items.map((i) => toInvoiceDTO(i)),
    total,
    page,
    pageSize: PAGE_SIZE,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

type Bucket = { amount: number; count: number };

/** Outstanding vs pending vs overdue, plus this month's collections. */
export async function billingSummary() {
  await connectDB();
  const company = await getCompany();
  const today = todayUTC();
  const warnEdge = addDays(today, company.warningDays ?? 3);
  const monthStart = startOfMonth(today);

  const [buckets] = await Invoice.aggregate<{
    outstanding: Bucket[];
    pending: Bucket[];
    dueSoon: Bucket[];
    overdue: Bucket[];
  }>([
    { $match: { status: { $in: OPEN } } },
    { $addFields: { balance: { $subtract: ["$amount", "$amountPaid"] } } },
    {
      $facet: {
        outstanding: [{ $group: { _id: null, amount: { $sum: "$balance" }, count: { $sum: 1 } } }],
        pending: [
          { $match: { dueDate: { $gt: warnEdge } } },
          { $group: { _id: null, amount: { $sum: "$balance" }, count: { $sum: 1 } } },
        ],
        dueSoon: [
          { $match: { dueDate: { $gte: today, $lte: warnEdge } } },
          { $group: { _id: null, amount: { $sum: "$balance" }, count: { $sum: 1 } } },
        ],
        overdue: [
          { $match: { dueDate: { $lt: today } } },
          { $group: { _id: null, amount: { $sum: "$balance" }, count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const [collected] = await Invoice.aggregate<{ amount: number; count: number }>([
    { $match: { "payments.date": { $gte: monthStart } } },
    { $unwind: "$payments" },
    { $match: { "payments.date": { $gte: monthStart } } },
    { $group: { _id: null, amount: { $sum: "$payments.amount" }, count: { $sum: 1 } } },
  ]);

  const pick = (b?: Bucket[]) => ({ amount: b?.[0]?.amount ?? 0, count: b?.[0]?.count ?? 0 });
  return {
    outstanding: pick(buckets?.outstanding),
    pending: pick(buckets?.pending),
    dueSoon: pick(buckets?.dueSoon),
    overdue: pick(buckets?.overdue),
    collectedThisMonth: { amount: collected?.amount ?? 0, count: collected?.count ?? 0 },
  };
}

export async function upcomingDue(limit = 6) {
  await connectDB();
  const company = await getCompany();
  const today = todayUTC();
  const items = await Invoice.find({
    status: { $in: OPEN },
    dueDate: { $lte: addDays(today, company.warningDays ?? 3) },
  })
    .populate("subscriber", "name phone")
    .sort({ dueDate: 1 })
    .limit(limit)
    .lean();
  return items.map((i) => toInvoiceDTO(i));
}

export async function recentPayments(limit = 6) {
  await connectDB();
  const rows = await Invoice.aggregate<{
    _id: Types.ObjectId;
    number: string;
    payment: { amount: number; method: string; date: Date };
    subscriber: { name: string }[];
  }>([
    { $match: { "payments.0": { $exists: true } } },
    { $unwind: "$payments" },
    { $sort: { "payments.date": -1, "payments.createdAt": -1 } },
    { $limit: limit },
    { $lookup: { from: "subscribers", localField: "subscriber", foreignField: "_id", as: "subscriber" } },
    { $project: { number: 1, payment: "$payments", "subscriber.name": 1 } },
  ]);
  return rows.map((r) => ({
    invoiceId: String(r._id),
    number: r.number,
    amount: r.payment.amount,
    method: r.payment.method,
    date: new Date(r.payment.date).toISOString(),
    subscriberName: r.subscriber[0]?.name ?? "Deleted subscriber",
  }));
}
