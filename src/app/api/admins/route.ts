import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { handler, HttpError, ok, readJson } from "@/lib/http";
import { inviteSchema } from "@/lib/validators";
import { Admin } from "@/models/Admin";

/** Invite (add) another admin with an email and password. */
export const POST = handler(async (req) => {
  const me = await requireAdmin();
  const { name, email, password } = inviteSchema.parse(await readJson(req));
  await connectDB();
  if (await Admin.exists({ email })) throw new HttpError(409, "An admin with this email already exists");
  const admin = await Admin.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdBy: me.id,
  });
  return ok({ id: String(admin._id) }, 201);
});
