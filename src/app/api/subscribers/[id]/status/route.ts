import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { subscriberStatusSchema } from "@/lib/validators";
import { Subscriber } from "@/models/Subscriber";
import { activateSubscriber } from "@/server/billing";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const { status } = subscriberStatusSchema.parse(await readJson(req));
  await connectDB();
  const sub = await Subscriber.findById(id);
  if (!sub) throw new HttpError(404, "Subscriber not found");

  // Switching service back on restarts the period from today — see activateSubscriber.
  if (sub.status !== "active" && status === "active") {
    const res = await activateSubscriber(sub._id);
    return ok({
      ok: true,
      invoicesCreated: res?.invoicesCreated ?? 0,
      rolled: res?.rolled ?? false,
      nextBillingDate: res?.nextBillingDate ?? null,
    });
  }

  sub.status = status;
  await sub.save();
  return ok({ ok: true, invoicesCreated: 0, rolled: false });
});
