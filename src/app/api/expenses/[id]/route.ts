import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { expenseSchema } from "@/lib/validators";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = expenseSchema.parse(await readJson(req));
  await connectDB();
  const expense = await Expense.findByIdAndUpdate(
    id,
    { ...data, date: toDateOnly(data.date) },
    { new: true, runValidators: true },
  );
  if (!expense) throw new HttpError(404, "Expense not found");
  return ok({ ok: true });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  await Expense.findByIdAndDelete(id);
  return ok({ ok: true });
});
