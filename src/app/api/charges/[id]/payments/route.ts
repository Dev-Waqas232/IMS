import { requireAdmin } from "@/lib/auth";
import { toDateOnly } from "@/lib/dates";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { chargePaymentSchema } from "@/lib/validators";
import { Charge } from "@/models/Charge";
import { payCharge } from "@/server/charges";

type Ctx = { params: Promise<{ id: string }> };

/** Money paid against one charge on its own, with no invoice involved. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = chargePaymentSchema.parse(await readJson(req));
  await connectDB();

  const charge = await Charge.findById(id, { status: 1, amount: 1, amountPaid: 1 }).lean();
  if (!charge) throw new HttpError(404, "Charge not found");
  if (charge.status === "void") throw new HttpError(409, "This charge is void");
  if ((charge.amountPaid ?? 0) >= charge.amount) throw new HttpError(409, "This charge is already paid");

  const res = await payCharge(id, {
    amount: data.amount,
    date: toDateOnly(data.date),
    method: data.method,
    reference: data.reference,
    note: data.note,
    adminId: admin.id,
  });
  // A charge cannot hold more than it is worth; the rest is simply not taken.
  return ok({ ok: true, applied: res?.applied ?? 0, balance: res?.balance ?? 0, status: res?.status });
});
