import { connectDB } from "@/lib/db";
import { Expense } from "@/models/Expense";
import type { CategoryDTO } from "@/types";
import { getCompany } from "@/server/queries/company";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/models/Expense";
import { iso } from "@/server/queries/serialize";

/** The owner's category list, each with how much has been spent against it. */
export async function listCategories(): Promise<CategoryDTO[]> {
  const company = await getCompany();
  await connectDB();
  const usage = await Expense.aggregate<{ _id: string; count: number; total: number; lastUsed: Date }>([
    { $group: { _id: "$category", count: { $sum: 1 }, total: { $sum: "$amount" }, lastUsed: { $max: "$date" } } },
  ]);
  const used = new Map(usage.map((u) => [u._id, u]));
  const names = company.expenseCategories?.length
    ? [...company.expenseCategories]
    : [...DEFAULT_EXPENSE_CATEGORIES];
  // Categories only present on old expenses still show up, so nothing is hidden.
  for (const u of usage) if (u._id && !names.includes(u._id)) names.push(u._id);

  return names
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const u = used.get(name);
      return {
        name,
        expenseCount: u?.count ?? 0,
        total: u?.total ?? 0,
        lastUsed: u?.lastUsed ? iso(u.lastUsed) : null,
      };
    });
}
