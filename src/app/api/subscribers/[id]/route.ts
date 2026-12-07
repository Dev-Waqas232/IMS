import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { subscriberUpdateSchema } from "@/lib/validators";
import { Invoice } from "@/models/Invoice";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = subscriberUpdateSchema.parse(await readJson(req));
  await connectDB();
  if (data.plan) {
    const plan = await Plan.findById(data.plan).lean();
    if (!plan) throw new HttpError(422, "Plan not found");
  }
  // Plan changes take effect from the next billing cycle (invoices snapshot the price).
  const sub = await Subscriber.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!sub) throw new HttpError(404, "Subscriber not found");
  return ok({ ok: true });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  const hasPayments = await Invoice.exists({ subscriber: id, amountPaid: { $gt: 0 } });
  if (hasPayments) {
    throw new HttpError(
      409,
      "This subscriber has payment history. Mark them inactive instead to keep your revenue records intact.",
    );
  }
  await Invoice.deleteMany({ subscriber: id });
  await Subscriber.findByIdAndDelete(id);
  return ok({ ok: true });
});
