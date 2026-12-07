import type { Metadata } from "next";
import { SubscribersView } from "@/components/subscribers/subscribers-view";
import { getCompanyDTO } from "@/server/queries/company";
import { listPlans } from "@/server/queries/plans";
import { listSubscribers, subscriberCounts } from "@/server/queries/subscribers";
import { todayUTC } from "@/lib/dates";

export const metadata: Metadata = { title: "Subscribers" };

type SP = Promise<{ q?: string; status?: string; plan?: string; page?: string }>;

export default async function SubscribersPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [data, plans, company, counts] = await Promise.all([
    listSubscribers({ q: sp.q, status: sp.status, plan: sp.plan, page: Number(sp.page) || 1 }),
    listPlans(),
    getCompanyDTO(),
    subscriberCounts(),
  ]);
  return (
    <SubscribersView
      data={data}
      plans={plans}
      counts={counts}
      currency={company.currency}
      today={todayUTC().toISOString()}
    />
  );
}
