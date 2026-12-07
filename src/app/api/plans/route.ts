import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, ok, readJson } from "@/lib/http";
import { planSchema } from "@/lib/validators";
import { Plan } from "@/models/Plan";

export const POST = handler(async (req) => {
  await requireAdmin();
  const data = planSchema.parse(await readJson(req));
  await connectDB();
  const plan = await Plan.create(data);
  return ok({ id: String(plan._id) }, 201);
});
