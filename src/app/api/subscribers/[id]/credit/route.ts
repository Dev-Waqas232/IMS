import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { creditSchema } from "@/lib/validators";
import { Subscriber } from "@/models/Subscriber";
import { addCredit } from "@/server/billing";

type Ctx = { params: Promise<{ id: string }> };

/** Take money in advance. It settles any open invoices first, the rest is held as credit. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = creditSchema.parse(await readJson(req));
  await connectDB();
  const exists = await Subscriber.exists({ _id: id });
  if (!exists) throw new HttpError(404, "Subscriber not found");

  const res = await addCredit(id, {
    amount: data.amount,
    date: toDateOnly(data.date),
    method: data.method,
    reference: data.reference,
    note: data.note,
    adminId: admin.id,
  });
  return ok({ ok: true, ...res }, 201);
});
