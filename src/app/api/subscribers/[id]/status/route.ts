import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { subscriberStatusSchema } from "@/lib/validators";
import { Subscriber } from "@/models/Subscriber";
import { billSubscriber, resumeBillingDate } from "@/server/billing";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const { status } = subscriberStatusSchema.parse(await readJson(req));
  await connectDB();
  const sub = await Subscriber.findById(id);
  if (!sub) throw new HttpError(404, "Subscriber not found");

  const reactivating = sub.status !== "active" && status === "active";
  sub.status = status;
  if (reactivating) {
    sub.nextBillingDate = resumeBillingDate(sub.nextBillingDate, sub.anchorDay);
  }
  await sub.save();
  const invoicesCreated = reactivating ? await billSubscriber(sub._id) : 0;
  return ok({ ok: true, invoicesCreated });
});
