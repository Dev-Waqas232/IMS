import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, ok, readJson } from "@/lib/http";
import { companySchema } from "@/lib/validators";
import { Company } from "@/models/Company";

export const PATCH = handler(async (req) => {
  await requireAdmin();
  const data = companySchema.parse(await readJson(req));
  await connectDB();
  await Company.findOneAndUpdate({}, data, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  return ok({ ok: true });
});
