import type { QueryFilter } from "mongoose";
import { connectDB } from "@/lib/db";
import { addMonths } from "@/lib/dates";
import { Expense, type ExpenseDoc } from "@/models/Expense";
import type { ExpenseDTO, Paginated } from "@/types";
import { iso } from "@/server/queries/serialize";

const PAGE_SIZE = 15;

export async function listExpenses(params: {
  month?: string;
  category?: string;
  q?: string;
  page?: number;
}): Promise<Paginated<ExpenseDTO> & { totalAmount: number; byCategory: { category: string; amount: number }[] }> {
  await connectDB();
  const filter: QueryFilter<ExpenseDoc> = {};
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const start = new Date(`${params.month}-01T00:00:00.000Z`);
    filter.date = { $gte: start, $lt: addMonths(start, 1) };
  }
  if (params.category) filter.category = params.category;
  if (params.q?.trim()) {
    const rx = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: rx }, { vendor: rx }, { note: rx }];
  }
  const page = Math.max(1, params.page ?? 1);
  const [items, total, agg] = await Promise.all([
    Expense.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Expense.countDocuments(filter),
    Expense.aggregate<{ _id: string; amount: number }>([
      { $match: filter },
      { $group: { _id: "$category", amount: { $sum: "$amount" } } },
      { $sort: { amount: -1 } },
    ]),
  ]);
  return {
    items: items.map((e) => ({
      id: String(e._id),
      title: e.title,
      category: e.category ?? "Other",
      amount: e.amount,
      date: iso(e.date),
      vendor: e.vendor ?? "",
      paymentMethod: e.paymentMethod ?? "cash",
      note: e.note ?? "",
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    totalAmount: agg.reduce((a, r) => a + r.amount, 0),
    byCategory: agg.map((r) => ({ category: r._id, amount: r.amount })),
  };
}
