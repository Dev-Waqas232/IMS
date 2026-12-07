import bcrypt from "bcryptjs";
import { setSessionCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { loginSchema } from "@/lib/validators";
import { Admin } from "@/models/Admin";

export const POST = handler(async (req) => {
  const { email, password } = loginSchema.parse(await readJson(req));
  await connectDB();
  const admin = await Admin.findOne({ email }).select("+passwordHash");
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }
  admin.lastLoginAt = new Date();
  await admin.save();
  await setSessionCookie({ id: String(admin._id), email: admin.email, tokenVersion: admin.tokenVersion ?? 0 });
  return ok({ ok: true });
});
