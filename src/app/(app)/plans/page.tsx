import type { Metadata } from "next";
import { PlansView } from "@/components/plans/plans-view";
import { getCompanyDTO } from "@/server/queries/company";
import { listPlans } from "@/server/queries/plans";

export const metadata: Metadata = { title: "Plans" };

type SP = Promise<{ q?: string; status?: string }>;

export default async function PlansPage({ searchParams }: { searchParams: SP }) {
  const [sp, plans, company] = await Promise.all([searchParams, listPlans(), getCompanyDTO()]);

  const counts = {
    total: plans.length,
    active: plans.filter((p) => p.isActive).length,
    inactive: plans.filter((p) => !p.isActive).length,
  };

  const q = sp.q?.trim().toLowerCase() ?? "";
  const visible = plans.filter((p) => {
    if (sp.status === "active" && !p.isActive) return false;
    if (sp.status === "inactive" && p.isActive) return false;
    if (q && !`${p.name} ${p.description}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <PlansView
      plans={visible}
      counts={counts}
      currency={company.currency}
      filtered={!!(q || sp.status)}
    />
  );
}
