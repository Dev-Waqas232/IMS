import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { todayUTC } from "@/lib/dates";
import { Charge } from "@/models/Charge";
import { Expense } from "@/models/Expense";
import { settleStatus } from "@/server/billing";

export type ChargePaymentMeta = {
  amount: number;
  date?: Date;
  method?: string;
  reference?: string;
  note?: string;
  invoice?: Types.ObjectId | null;
  adminId?: string | null;
};

/**
 * Records money against one charge, capped at what it still owes. Returns what
 * was actually taken, so callers can pass the remainder somewhere else.
 */
export async function payCharge(chargeId: string | Types.ObjectId, meta: ChargePaymentMeta) {
  await connectDB();
  const charge = await Charge.findById(chargeId);
  if (!charge) return null;
  if (charge.status === "void") return { applied: 0, balance: 0, status: charge.status };

  const balance = charge.amount - (charge.amountPaid ?? 0);
  const applied = Math.min(Math.max(meta.amount, 0), balance);
  if (applied <= 0) return { applied: 0, balance, status: charge.status };

  charge.payments.push({
    amount: applied,
    method: meta.method ?? "cash",
    date: meta.date ?? todayUTC(),
    reference: meta.reference ?? "",
    note: meta.note ?? "",
    invoice: meta.invoice ?? null,
    recordedBy: meta.adminId ?? null,
  });
  charge.amountPaid = (charge.amountPaid ?? 0) + applied;
  charge.status = settleStatus(charge.amount, charge.amountPaid);
  await charge.save();
  return { applied, balance: charge.amount - charge.amountPaid, status: charge.status };
}

/**
 * Spends `amount` across the given charges, in the order asked for, never more
 * than each one still owes. Used when an invoice payment carries extra money the
 * admin has pointed at specific charges.
 */
export async function allocateToCharges(
  subscriberId: string | Types.ObjectId,
  allocations: { charge: string; amount: number }[],
  meta: Omit<ChargePaymentMeta, "amount">,
) {
  await connectDB();
  let total = 0;
  const settled: string[] = [];
  for (const a of allocations) {
    // Scoped to the subscriber so a payment can never land on someone else's charge.
    const owned = await Charge.exists({ _id: a.charge, subscriber: subscriberId });
    if (!owned) continue;
    const res = await payCharge(a.charge, { ...meta, amount: a.amount });
    if (!res) continue;
    total += res.applied;
    if (res.status === "paid" && res.applied > 0) settled.push(String(a.charge));
  }
  return { applied: total, settled };
}

/** What a subscriber still owes on charges alone. */
export async function chargeBalance(subscriberId: string | Types.ObjectId) {
  await connectDB();
  const [row] = await Charge.aggregate<{ balance: number }>([
    { $match: { subscriber: new Types.ObjectId(String(subscriberId)), status: { $in: ["unpaid", "partial"] } } },
    { $group: { _id: null, balance: { $sum: { $subtract: ["$amount", "$amountPaid"] } } } },
  ]);
  return row?.balance ?? 0;
}

/**
 * Creates the company expense that a charge's optional "cost to us" records, so
 * the margin on a job is visible without double-entering it.
 */
export async function recordChargeCost(opts: {
  title: string;
  amount: number;
  category: string;
  date: Date;
  note?: string;
}) {
  if (opts.amount <= 0) return null;
  await connectDB();
  return Expense.create({
    title: opts.title,
    category: opts.category || "Equipment",
    amount: opts.amount,
    date: opts.date,
    note: opts.note ?? "",
  });
}
