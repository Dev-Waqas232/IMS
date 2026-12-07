import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifySession } from "@/lib/jwt";

const PUBLIC_PAGES = ["/login", "/forgot-password", "/reset-password"];

/** Optimistic auth check: redirects signed-out users to /login and signed-in users away from it. */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(AUTH_COOKIE)?.value);
  const isPublic = PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!session && !isPublic) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages only — API routes do their own auth (and cron must stay reachable).
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
