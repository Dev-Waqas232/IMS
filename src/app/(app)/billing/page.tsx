import type { Metadata } from "next";
import { BillingView } from "@/components/billing/billing-view";
import { todayUTC } from "@/lib/dates";
import { getCompanyDTO } from "@/server/queries/company";
import { openChargesForMany } from "@/server/queries/charges";
import { billingSummary, listInvoices } from "@/server/queries/invoices";
import { Types } from "mongoose";

export const metadata: Metadata = { title: "Billing" };

type SP = Promise<{ tab?: string; q?: string; month?: string; page?: string }>;

export default async function BillingPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [data, summary, company] = await Promise.all([
    listInvoices({ tab: sp.tab, q: sp.q, month: sp.month, page: Number(sp.page) || 1 }),
    billingSummary(),
    getCompanyDTO(),
  ]);
  // Open charges for whoever is on this page, so a payment screen can offer them.
  const ids = [...new Set(data.items.map((i) => i.subscriber?.id).filter(Boolean) as string[])];
  const chargeMap = await openChargesForMany(ids.map((id) => new Types.ObjectId(id)));
  const chargesBySubscriber = Object.fromEntries(chargeMap);

  return (
    <BillingView
      chargesBySubscriber={chargesBySubscriber}
      data={data}
      summary={summary}
      currency={company.currency}
      warningDays={company.warningDays}
      today={todayUTC().toISOString()}
      tab={sp.tab ?? "all"}
    />
  );
}
