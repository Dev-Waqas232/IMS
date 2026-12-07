import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Admin } from "@/models/Admin";
import { AUTH_COOKIE, SESSION_DAYS, signSession, verifySession } from "@/lib/jwt";
import { HttpError } from "@/lib/http";

export type CurrentAdmin = {
  id: string;
  name: string;
  email: string;
  avatar: string;
};

export async function setSessionCookie(admin: { id: string; email: string; tokenVersion: number }) {
  const token = await signSession({ sub: admin.id, email: admin.email, v: admin.tokenVersion });
  const store = await cookies();
  store.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(AUTH_COOKIE);
}

/** Returns the signed-in admin or null. */
export async function getCurrentAdmin(): Promise<CurrentAdmin | null> {
  const store = await cookies();
  const session = await verifySession(store.get(AUTH_COOKIE)?.value);
  if (!session) return null;
  await connectDB();
  const admin = await Admin.findById(session.sub).lean();
  if (!admin || (admin.tokenVersion ?? 0) !== session.v) return null;
  return {
    id: String(admin._id),
    name: admin.name,
    email: admin.email,
    avatar: admin.avatar ?? "",
  };
}

/** For route handlers: throws 401 if not signed in. */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) throw new HttpError(401, "Not authenticated");
  return admin;
}

/** For server components/pages: redirects to /login if not signed in. */
export async function requireAdminPage(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");
  return admin;
}
