import type { Metadata } from "next";
import { ChargesView } from "@/components/charges/charges-view";
import { todayUTC } from "@/lib/dates";
import { chargeCounts, listCharges } from "@/server/queries/charges";
import { getCompanyDTO } from "@/server/queries/company";
import { listSubscribers } from "@/server/queries/subscribers";

export const metadata: Metadata = { title: "Charges" };

type SP = Promise<{ status?: string; q?: string; page?: string }>;

export default async function ChargesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [data, counts, company, subscribers] = await Promise.all([
    listCharges({ status: sp.status, q: sp.q, page: Number(sp.page) || 1 }),
    chargeCounts(),
    getCompanyDTO(),
    // Enough to pick from when raising a charge; the form searches within them.
    listSubscribers({ page: 1 }),
  ]);
  return (
    <ChargesView
      data={data}
      counts={counts}
      subscribers={subscribers.items}
      categories={company.expenseCategories}
      currency={company.currency}
      today={todayUTC().toISOString()}
    />
  );
}
