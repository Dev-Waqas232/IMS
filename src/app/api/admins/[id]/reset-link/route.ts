import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok } from "@/lib/http";
import { hashToken, randomToken } from "@/lib/tokens";
import { Admin } from "@/models/Admin";

type Ctx = { params: Promise<{ id: string }> };

const RESET_HOURS = 24;

/** Generates a one-time password reset link for an admin (shown in the UI, no email). */
export const POST = handler<Ctx>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  await connectDB();
  const token = randomToken();
  const admin = await Admin.findByIdAndUpdate(id, {
    resetTokenHash: hashToken(token),
    resetTokenExpires: new Date(Date.now() + RESET_HOURS * 60 * 60 * 1000),
  });
  if (!admin) throw new HttpError(404, "Admin not found");
  const origin = process.env.APP_URL || new URL(req.url).origin;
  return ok({ url: `${origin}/reset-password?token=${token}`, expiresInHours: RESET_HOURS });
});
