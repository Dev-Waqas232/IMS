import { requireAdmin } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { runBilling } from "@/server/billing";

/** Manual "Run billing now" from the Billing page (same job as the daily cron). */
export const POST = handler(async () => {
  await requireAdmin();
  return ok(await runBilling());
});
