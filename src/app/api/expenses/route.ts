import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { handler, ok, readJson } from "@/lib/http";
import { expenseSchema } from "@/lib/validators";
import { Expense } from "@/models/Expense";

export const POST = handler(async (req) => {
  await requireAdmin();
  const data = expenseSchema.parse(await readJson(req));
  await connectDB();
  const expense = await Expense.create({ ...data, date: toDateOnly(data.date) });
  return ok({ id: String(expense._id) }, 201);
});
