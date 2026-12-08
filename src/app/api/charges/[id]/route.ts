import { requireAdmin } from "@/lib/auth";
import { toDateOnly } from "@/lib/dates";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { chargeUpdateSchema } from "@/lib/validators";
import { Charge } from "@/models/Charge";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = chargeUpdateSchema.parse(await readJson(req));
  await connectDB();
  const charge = await Charge.findById(id);
  if (!charge) throw new HttpError(404, "Charge not found");
  if (charge.status === "void") throw new HttpError(409, "This charge is void");

  if (data.title !== undefined) charge.title = data.title;
  if (data.note !== undefined) charge.note = data.note;
  if (data.date !== undefined) charge.date = toDateOnly(data.date);
  if (data.amount !== undefined) {
    // Editing the amount below what has been paid would invent a refund.
    if (data.amount < (charge.amountPaid ?? 0)) {
      throw new HttpError(422, "Amount cannot be less than what has already been paid");
    }
    charge.amount = data.amount;
    charge.status = charge.amountPaid >= charge.amount ? "paid" : charge.amountPaid > 0 ? "partial" : "unpaid";
  }
  await charge.save();
  return ok({ ok: true, status: charge.status });
});

/** Charges with money against them are voided, never deleted, so the books keep their history. */
export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  const charge = await Charge.findById(id);
  if (!charge) throw new HttpError(404, "Charge not found");

  if ((charge.amountPaid ?? 0) > 0) {
    charge.status = "void";
    charge.voidReason = "Cancelled after payment";
    await charge.save();
    return ok({ ok: true, voided: true });
  }
  await charge.deleteOne();
  return ok({ ok: true, voided: false });
});
