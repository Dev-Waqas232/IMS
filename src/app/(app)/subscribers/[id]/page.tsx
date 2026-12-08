import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubscriberDetail } from "@/components/subscribers/subscriber-detail";
import { todayUTC } from "@/lib/dates";
import { getCompanyDTO } from "@/server/queries/company";
import { listPlans } from "@/server/queries/plans";
import { getSubscriber } from "@/server/queries/subscribers";

export const metadata: Metadata = { title: "Subscriber" };

export default async function SubscriberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, company, plans] = await Promise.all([getSubscriber(id), getCompanyDTO(), listPlans()]);
  if (!data) notFound();
  return (
    <SubscriberDetail
      {...data}
      plans={plans}
      currency={company.currency}
      categories={company.expenseCategories}
      warningDays={company.warningDays}
      today={todayUTC().toISOString()}
    />
  );
}
