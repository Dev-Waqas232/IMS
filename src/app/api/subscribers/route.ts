import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toDateOnly } from "@/lib/dates";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { subscriberSchema } from "@/lib/validators";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";
import { billSubscriber, resumeBillingDate } from "@/server/billing";

export const POST = handler(async (req) => {
  await requireAdmin();
  const data = subscriberSchema.parse(await readJson(req));
  await connectDB();
  const plan = await Plan.findById(data.plan).lean();
  if (!plan || !plan.isActive) throw new HttpError(422, "Select an active plan");

  const startDate = toDateOnly(data.startDate);
  const anchorDay = startDate.getUTCDate();
  // Back-dated starts: bill from the cycle that contains today, not every missed month.
  const nextBillingDate = resumeBillingDate(startDate, anchorDay);

  const sub = await Subscriber.create({ ...data, startDate, anchorDay, nextBillingDate, status: "active" });
  const invoices = await billSubscriber(sub._id);
  return ok({ id: String(sub._id), invoicesCreated: invoices }, 201);
});
