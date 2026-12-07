import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok, readJson } from "@/lib/http";
import { planSchema } from "@/lib/validators";
import { Plan } from "@/models/Plan";
import { Subscriber } from "@/models/Subscriber";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  const data = planSchema.partial().parse(await readJson(req));
  await connectDB();
  const plan = await Plan.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!plan) throw new HttpError(404, "Plan not found");
  return ok({ ok: true });
});

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  const inUse = await Subscriber.countDocuments({ plan: id });
  if (inUse > 0) {
    throw new HttpError(
      409,
      `This plan is assigned to ${inUse} subscriber${inUse === 1 ? "" : "s"}. Deactivate it instead.`,
    );
  }
  await Plan.findByIdAndDelete(id);
  return ok({ ok: true });
});
