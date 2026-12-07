import { handler, HttpError, ok } from "@/lib/http";
import { safeEqual } from "@/lib/tokens";
import { runBilling } from "@/server/billing";

export const dynamic = "force-dynamic";

/**
 * Daily billing job. Public endpoint, protected by a shared secret.
 * Called by .github/workflows/billing-cron.yml:
 *   curl -X POST -H "x-cron-secret: $CRON_SECRET" https://your-app/api/cron/billing
 * Also accepts `Authorization: Bearer <CRON_SECRET>`.
 */
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new HttpError(500, "CRON_SECRET is not configured");
  const header =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!safeEqual(header, secret)) throw new HttpError(401, "Invalid cron secret");
  return ok(await runBilling());
}

export const POST = handler(run);
export const GET = handler(run);
