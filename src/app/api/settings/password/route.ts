import bcrypt from "bcryptjs";
import { requireAdmin, setSessionCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validators";
import { Admin } from "@/models/Admin";

export const POST = handler(async (req) => {
  const me = await requireAdmin();
  const { currentPassword, newPassword } = changePasswordSchema.parse(await readJson(req));
  await connectDB();
  const admin = await Admin.findById(me.id).select("+passwordHash");
  if (!admin) throw new HttpError(404, "Admin not found");
  if (!(await bcrypt.compare(currentPassword, admin.passwordHash))) {
    throw new HttpError(422, "Current password is incorrect");
  }
  admin.passwordHash = await bcrypt.hash(newPassword, 12);
  admin.tokenVersion = (admin.tokenVersion ?? 0) + 1; // sign out other devices
  await admin.save();
  await setSessionCookie({ id: String(admin._id), email: admin.email, tokenVersion: admin.tokenVersion });
  return ok({ ok: true });
});
