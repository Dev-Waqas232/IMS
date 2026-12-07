import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { profileSchema } from "@/lib/validators";
import { Admin } from "@/models/Admin";

export const PATCH = handler(async (req) => {
  const me = await requireAdmin();
  const data = profileSchema.parse(await readJson(req));
  await connectDB();
  if (data.email !== me.email) {
    const taken = await Admin.exists({ email: data.email, _id: { $ne: me.id } });
    if (taken) throw new HttpError(409, "Another admin already uses this email");
  }
  await Admin.findByIdAndUpdate(me.id, data, { runValidators: true });
  return ok({ ok: true });
});
