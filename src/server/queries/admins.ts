import { connectDB } from "@/lib/db";
import { Admin } from "@/models/Admin";
import type { AdminDTO } from "@/types";
import { iso } from "@/server/queries/serialize";

export async function listAdmins(): Promise<AdminDTO[]> {
  await connectDB();
  const admins = await Admin.find().sort({ createdAt: 1 }).lean();
  return admins.map((a) => ({
    id: String(a._id),
    name: a.name,
    email: a.email,
    avatar: a.avatar ?? "",
    lastLoginAt: a.lastLoginAt ? iso(a.lastLoginAt) : null,
    createdAt: iso((a as { createdAt?: Date }).createdAt),
  }));
}
