import { connectDB } from "@/lib/db";
import { addMonths, monthKey, startOfMonth, todayUTC } from "@/lib/dates";
import { Charge } from "@/models/Charge";
import { Expense } from "@/models/Expense";
import { Invoice } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import type { MonthPoint } from "@/types";

/** Billed (invoiced), collected (payments) and expenses per month for the last `months` months. */
export async function monthlySeries(months = 12): Promise<MonthPoint[]> {
  await connectDB();
  const end = addMonths(startOfMonth(todayUTC()), 1);
  const start = addMonths(end, -months);
  const fmt = { $dateToString: { format: "%Y-%m", date: "$d", timezone: "UTC" } };

  const [billed, collected, expenses, charges] = await Promise.all([
    Invoice.aggregate<{ _id: string; total: number }>([
      { $match: { status: { $ne: "void" }, issueDate: { $gte: start, $lt: end } } },
      { $addFields: { d: "$issueDate" } },
      { $group: { _id: fmt, total: { $sum: "$amount" } } },
    ]),
    Invoice.aggregate<{ _id: string; total: number }>([
      { $match: { "payments.date": { $gte: start, $lt: end } } },
      { $unwind: "$payments" },
      { $match: { "payments.date": { $gte: start, $lt: end } } },
      { $addFields: { d: "$payments.date" } },
      { $group: { _id: fmt, total: { $sum: "$payments.amount" } } },
    ]),
    Expense.aggregate<{ _id: string; total: number }>([
      { $match: { date: { $gte: start, $lt: end } } },
      { $addFields: { d: "$date" } },
      { $group: { _id: fmt, total: { $sum: "$amount" } } },
    ]),
    // Money collected on one-off customer charges, kept apart from subscription
    // revenue so each can be read on its own.
    Charge.aggregate<{ _id: string; total: number }>([
      { $match: { "payments.date": { $gte: start, $lt: end } } },
      { $unwind: "$payments" },
      { $match: { "payments.date": { $gte: start, $lt: end } } },
      { $addFields: { d: "$payments.date" } },
      { $group: { _id: fmt, total: { $sum: "$payments.amount" } } },
    ]),
  ]);

  const toMap = (rows: { _id: string; total: number }[]) => new Map(rows.map((r) => [r._id, r.total]));
  const b = toMap(billed);
  const c = toMap(collected);
  const e = toMap(expenses);
  const ch = toMap(charges);

  const out: MonthPoint[] = [];
  for (let i = 0; i < months; i++) {
    const key = monthKey(addMonths(start, i));
    const collectedAmt = c.get(key) ?? 0;
    const exp = e.get(key) ?? 0;
    const chargeAmt = ch.get(key) ?? 0;
    out.push({
      month: key,
      billed: b.get(key) ?? 0,
      collected: collectedAmt,
      expenses: exp,
      charges: chargeAmt,
      profit: collectedAmt + chargeAmt - exp,
    });
  }
  return out;
}

/** Collected revenue per plan for a date range (by invoice plan name). */
export async function revenueByPlan(months = 12) {
  await connectDB();
  const start = addMonths(startOfMonth(todayUTC()), -(months - 1));
  return Invoice.aggregate<{ _id: string; collected: number; billed: number; invoices: number }>([
    { $match: { status: { $ne: "void" }, issueDate: { $gte: start } } },
    {
      $group: {
        _id: "$planName",
        billed: { $sum: "$amount" },
        collected: { $sum: "$amountPaid" },
        invoices: { $sum: 1 },
      },
    },
    { $sort: { billed: -1 } },
  ]);
}

/** Monthly recurring revenue: sum of plan prices for active subscribers. */
export async function currentMRR() {
  await connectDB();
  const [row] = await Subscriber.aggregate<{ mrr: number }>([
    { $match: { status: "active" } },
    { $lookup: { from: "plans", localField: "plan", foreignField: "_id", as: "p" } },
    { $unwind: "$p" },
    { $group: { _id: null, mrr: { $sum: "$p.price" } } },
  ]);
  return row?.mrr ?? 0;
}
