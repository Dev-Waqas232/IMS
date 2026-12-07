import type { Metadata } from "next";
import { BillingView } from "@/components/billing/billing-view";
import { todayUTC } from "@/lib/dates";
import { getCompanyDTO } from "@/server/queries/company";
import { billingSummary, listInvoices } from "@/server/queries/invoices";

export const metadata: Metadata = { title: "Billing" };

type SP = Promise<{ tab?: string; q?: string; month?: string; page?: string }>;

export default async function BillingPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [data, summary, company] = await Promise.all([
    listInvoices({ tab: sp.tab, q: sp.q, month: sp.month, page: Number(sp.page) || 1 }),
    billingSummary(),
    getCompanyDTO(),
  ]);
  return (
    <BillingView
      data={data}
      summary={summary}
      currency={company.currency}
      warningDays={company.warningDays}
      dueDays={company.dueDays}
      today={todayUTC().toISOString()}
      tab={sp.tab ?? "all"}
    />
  );
}
