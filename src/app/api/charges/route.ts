import { requireAdmin } from "@/lib/auth";
import { toDateOnly } from "@/lib/dates";
import { connectDB } from "@/lib/db";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { chargeSchema } from "@/lib/validators";
import { Charge } from "@/models/Charge";
import { Subscriber } from "@/models/Subscriber";
import { recordChargeCost } from "@/server/charges";

/**
 * Bills a customer for a one-off thing: hardware, cable, an installation job.
 * `paidNow` is the over-the-counter case — the charge is created and settled in
 * one go. Otherwise it sits in their outstanding until payments come in.
 */
export const POST = handler(async (req) => {
  const admin = await requireAdmin();
  const data = chargeSchema.parse(await readJson(req));
  await connectDB();

  const sub = await Subscriber.findById(data.subscriber, { _id: 1 }).lean();
  if (!sub) throw new HttpError(404, "Subscriber not found");

  const date = toDateOnly(data.date);
  const cost = await recordChargeCost({
    title: `${data.title} (for customer)`,
    amount: data.costAmount ?? 0,
    category: data.costCategory || "Equipment",
    date,
    note: "Cost of a customer charge",
  });

  const charge = await Charge.create({
    subscriber: sub._id,
    title: data.title,
    note: data.note,
    amount: data.amount,
    date,
    costAmount: data.costAmount ?? 0,
    costExpense: cost?._id ?? null,
    ...(data.paidNow
      ? {
          amountPaid: data.amount,
          status: "paid",
          payments: [
            {
              amount: data.amount,
              method: data.paidMethod,
              date,
              note: "Paid on the spot",
              recordedBy: admin.id,
            },
          ],
        }
      : {}),
  });

  return ok({ id: String(charge._id), status: charge.status, expenseCreated: !!cost }, 201);
});
