import { SignJWT, jwtVerify } from "jose";

/** Edge-safe JWT helpers (used by proxy.ts and server code). */

export const AUTH_COOKIE = "ims_token";
export const SESSION_DAYS = 1;

export type SessionPayload = { sub: string; email: string; v: number };

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET must be set (16+ chars)");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ email: payload.email, v: payload.v })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return { sub: payload.sub, email: String(payload.email ?? ""), v: Number(payload.v ?? 0) };
  } catch {
    return null;
  }
}
