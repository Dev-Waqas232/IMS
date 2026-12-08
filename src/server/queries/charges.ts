import { Types, type QueryFilter } from "mongoose";
import { connectDB } from "@/lib/db";
import { OPEN_INVOICE_STATUSES } from "@/lib/billing";
import { Charge, type ChargeDoc } from "@/models/Charge";
import { Subscriber } from "@/models/Subscriber";
import type { ChargeDTO, Paginated } from "@/types";
import { toChargeDTO } from "@/server/queries/serialize";

const PAGE_SIZE = 15;

/** Open charge balance per subscriber, for the outstanding totals on the list. */
export async function chargeBalancesFor(ids: Types.ObjectId[]) {
  if (!ids.length) return new Map<string, number>();
  await connectDB();
  const rows = await Charge.aggregate<{ _id: Types.ObjectId; balance: number }>([
    { $match: { subscriber: { $in: ids }, status: { $in: [...OPEN_INVOICE_STATUSES] } } },
    { $group: { _id: "$subscriber", balance: { $sum: { $subtract: ["$amount", "$amountPaid"] } } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.balance]));
}

/** Every still-open charge for one subscriber, oldest first — what a payment can be pointed at. */
export async function openChargesFor(subscriberId: string): Promise<ChargeDTO[]> {
  await connectDB();
  if (!Types.ObjectId.isValid(subscriberId)) return [];
  const rows = await Charge.find({
    subscriber: new Types.ObjectId(subscriberId),
    status: { $in: [...OPEN_INVOICE_STATUSES] },
  })
    .sort({ date: 1, createdAt: 1 })
    .lean();
  return rows.map((c) => toChargeDTO(c));
}

/** Open charges for several subscribers at once, keyed by subscriber id. */
export async function openChargesForMany(ids: Types.ObjectId[]) {
  const map = new Map<string, ChargeDTO[]>();
  if (!ids.length) return map;
  await connectDB();
  const rows = await Charge.find({
    subscriber: { $in: ids },
    status: { $in: [...OPEN_INVOICE_STATUSES] },
  })
    .sort({ date: 1, createdAt: 1 })
    .lean();
  for (const r of rows) {
    const key = String(r.subscriber);
    map.set(key, [...(map.get(key) ?? []), toChargeDTO(r)]);
  }
  return map;
}

export async function chargesForSubscriber(subscriberId: Types.ObjectId): Promise<ChargeDTO[]> {
  await connectDB();
  const rows = await Charge.find({ subscriber: subscriberId }).sort({ date: -1, createdAt: -1 }).lean();
  return rows.map((c) => toChargeDTO(c));
}

export async function listCharges(params: {
  q?: string;
  status?: string;
  subscriber?: string;
  page?: number;
}): Promise<Paginated<ChargeDTO> & { totals: { billed: number; collected: number; outstanding: number } }> {
  await connectDB();
  const filter: QueryFilter<ChargeDoc> = {};
  if (params.status === "outstanding") filter.status = { $in: [...OPEN_INVOICE_STATUSES] };
  else if (params.status && ["unpaid", "partial", "paid", "void"].includes(params.status)) {
    filter.status = params.status as ChargeDoc["status"];
  }
  if (params.subscriber && Types.ObjectId.isValid(params.subscriber)) {
    filter.subscriber = new Types.ObjectId(params.subscriber);
  }
  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    // Charges are searched by what they were for, and by who owes them.
    const subs = await Subscriber.find({ $or: [{ name: rx }, { phone: rx }] }, { _id: 1 }).lean();
    filter.$or = [{ title: rx }, { note: rx }, { subscriber: { $in: subs.map((s) => s._id) } }];
  }

  const page = Math.max(1, params.page ?? 1);
  const [items, total, agg] = await Promise.all([
    Charge.find(filter)
      .populate("subscriber", "name phone")
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Charge.countDocuments(filter),
    Charge.aggregate<{ _id: null; billed: number; collected: number }>([
      { $match: { ...filter, status: { $ne: "void" } } },
      { $group: { _id: null, billed: { $sum: "$amount" }, collected: { $sum: "$amountPaid" } } },
    ]),
  ]);
  const billed = agg[0]?.billed ?? 0;
  const collected = agg[0]?.collected ?? 0;
  return {
    items: items.map((c) => toChargeDTO(c)),
    total,
    page,
    pageSize: PAGE_SIZE,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    totals: { billed, collected, outstanding: Math.max(0, billed - collected) },
  };
}

export async function chargeCounts() {
  await connectDB();
  const rows = await Charge.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const m = Object.fromEntries(rows.map((r) => [r._id, r.count])) as Record<string, number>;
  const open = (m.unpaid ?? 0) + (m.partial ?? 0);
  return {
    all: open + (m.paid ?? 0) + (m.void ?? 0),
    outstanding: open,
    paid: m.paid ?? 0,
    void: m.void ?? 0,
  };
}
