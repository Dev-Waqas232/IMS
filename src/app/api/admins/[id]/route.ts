import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { assertObjectId, handler, HttpError, ok } from "@/lib/http";
import { Admin } from "@/models/Admin";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const me = await requireAdmin();
  const { id } = await params;
  assertObjectId(id);
  if (id === me.id) throw new HttpError(409, "You can't remove your own account");
  await connectDB();
  if ((await Admin.countDocuments()) <= 1) throw new HttpError(409, "At least one admin is required");
  await Admin.findByIdAndDelete(id);
  return ok({ ok: true });
});
