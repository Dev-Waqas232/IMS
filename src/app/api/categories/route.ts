import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { HttpError, handler, ok, readJson } from "@/lib/http";
import { categoryRenameSchema, categorySchema } from "@/lib/validators";
import { Company } from "@/models/Company";
import { DEFAULT_EXPENSE_CATEGORIES, Expense } from "@/models/Expense";
import { getCompany } from "@/server/queries/company";

const MAX = 40;
const sorted = (list: string[]) => [...list].sort((a, b) => a.localeCompare(b));

async function currentList() {
  const company = await getCompany();
  const list = company.expenseCategories?.length
    ? [...company.expenseCategories]
    : [...DEFAULT_EXPENSE_CATEGORIES];
  return { companyId: company._id, list };
}

async function save(companyId: unknown, list: string[]) {
  await connectDB();
  await Company.updateOne({ _id: companyId }, { $set: { expenseCategories: sorted(list) } });
  return sorted(list);
}

/** Add a category. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { name } = categorySchema.parse(await readJson(req));
  const { companyId, list } = await currentList();
  if (list.some((c) => c.toLowerCase() === name.toLowerCase())) throw new HttpError(409, `"${name}" already exists`);
  if (list.length >= MAX) throw new HttpError(422, `You can keep up to ${MAX} categories`);
  return ok({ categories: await save(companyId, [...list, name]) }, 201);
});

/** Rename a category and move every expense that uses it. */
export const PATCH = handler(async (req) => {
  await requireAdmin();
  const { from, to } = categoryRenameSchema.parse(await readJson(req));
  const { companyId, list } = await currentList();
  if (!list.includes(from)) throw new HttpError(404, "Category not found");
  if (from === to) return ok({ categories: sorted(list), moved: 0 });
  if (list.some((c) => c !== from && c.toLowerCase() === to.toLowerCase())) {
    throw new HttpError(409, `"${to}" already exists`);
  }
  await connectDB();
  const res = await Expense.updateMany({ category: from }, { $set: { category: to } });
  const categories = await save(companyId, list.map((c) => (c === from ? to : c)));
  return ok({ categories, moved: res.modifiedCount });
});

/** Remove a category (blocked while expenses still use it). */
export const DELETE = handler(async (req) => {
  await requireAdmin();
  const { name } = categorySchema.parse(await readJson(req));
  const { companyId, list } = await currentList();
  if (!list.includes(name)) throw new HttpError(404, "Category not found");
  if (list.length <= 1) throw new HttpError(422, "Keep at least one category");
  await connectDB();
  const used = await Expense.countDocuments({ category: name });
  if (used > 0) throw new HttpError(409, `${used} expense${used === 1 ? "" : "s"} still use "${name}" — move them first`);
  return ok({ categories: await save(companyId, list.filter((c) => c !== name)) });
});
