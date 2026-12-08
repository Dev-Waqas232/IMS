import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { creditSchema } from "@/lib/validators";
import { OPEN_INVOICE_STATUSES } from "@/lib/billing";
import { Invoice } from "@/models/Invoice";
import { Subscriber } from "@/models/Subscriber";
import { activateSubscriber, addCredit } from "@/server/billing";

type Ctx = { params: Promise<{ id: string }> };

/** Take money in advance. It settles any open invoices first, the rest is held as credit. */
export const POST = handler<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = creditSchema.parse(await readJson(req));
  await connectDB();
  const sub = await Subscriber.exists({ _id: id });
  if (!sub) throw new HttpError(404, "Subscriber not found");

  const date = toDateOnly(data.date);
  // Remembered before the credit is spent, so we can tell whether this money is
  // what cleared the lapsed period.
  const lapsed = await Invoice.findOne({
    subscriber: id,
    status: { $in: [...OPEN_INVOICE_STATUSES] },
  })
    .sort({ periodStart: -1 })
    .select({ _id: 1 })
    .lean();

  const res = await addCredit(id, {
    amount: data.amount,
    date,
    method: data.method,
    reference: data.reference,
    note: data.note,
    adminId: admin.id,
  });

  // Credit that settles a disconnected customer's invoice reconnects them and
  // starts the new period on the day the money arrived, exactly like a payment.
  let reactivated = false;
  if (lapsed) {
    const [current, owner] = await Promise.all([
      Invoice.findById(lapsed._id),
      Subscriber.findById(id, { status: 1 }).lean(),
    ]);
    if (current?.status === "paid" && owner?.status === "suspended") {
      await activateSubscriber(id, date, { invoice: current });
      reactivated = true;
    }
  }

  return ok({ ok: true, ...res, reactivated }, 201);
});
