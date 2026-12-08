"use client";
import { AlertCircle, CheckCircle2, Clock, CreditCard, Hourglass, PlayCircle, Receipt, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InvoiceTable } from "@/components/billing/invoice-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { FilterBar, MonthFilter, Pagination, SearchBox, Tabs } from "@/components/ui/url-controls";
import { api, apiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { ChargeDTO, InvoiceDTO, Paginated } from "@/types";

type Bucket = { amount: number; count: number };
type Summary = { outstanding: Bucket; pending: Bucket; dueSoon: Bucket; overdue: Bucket; collectedThisMonth: Bucket };

export function BillingView({
  data,
  summary,
  currency,
  warningDays,
  today,
  tab,
  chargesBySubscriber,
}: {
  data: Paginated<InvoiceDTO>;
  summary: Summary;
  currency: string;
  warningDays: number;
  today: string;
  tab: string;
  chargesBySubscriber: Record<string, ChargeDTO[]>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [running, setRunning] = useState(false);

  const runBilling = async () => {
    setRunning(true);
    try {
      const { data: r } = await api.post("/billing/run");
      toast.success(
        r.invoicesCreated
          ? `Created ${r.invoicesCreated} invoice${r.invoicesCreated === 1 ? "" : "s"}`
          : "Billing is up to date. No new invoices were due.",
      );
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <PageHeader
        icon={<CreditCard />}
        title="Billing"
        description="Invoices are issued on each subscriber's billing day and are due the same day."
        actions={
          <Button variant="outline" onClick={runBilling} loading={running} title="Generate any invoices due up to today (the daily cron does this automatically)">
            {!running && <PlayCircle className="h-4 w-4" />} Run billing now
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard index={0} label="Total outstanding" value={formatMoney(summary.outstanding.amount, currency)} sub={`${summary.outstanding.count} open invoices`} icon={<Wallet />} accent="primary" />
        <StatCard index={1} label="Pending" value={formatMoney(summary.pending.amount, currency)} sub={`${summary.pending.count} not yet due`} icon={<Hourglass />} accent="copper" />
        <StatCard index={2} label="Due soon" value={formatMoney(summary.dueSoon.amount, currency)} sub={`${summary.dueSoon.count} due within ${warningDays} days`} icon={<Clock />} accent="amber" />
        <StatCard index={3} label="Overdue" value={formatMoney(summary.overdue.amount, currency)} sub={`${summary.overdue.count} past due date`} icon={<AlertCircle />} accent="red" />
        <StatCard index={4} className="col-span-2 lg:col-span-1" label="Collected this month" value={formatMoney(summary.collectedThisMonth.amount, currency)} sub={`${summary.collectedThisMonth.count} payments`} icon={<CheckCircle2 />} accent="green" />
      </div>

      <div className="mb-4 flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <Tabs
          param="tab"
          defaultValue="all"
          tabs={[
            { value: "all", label: "All", icon: <Receipt /> },
            { value: "outstanding", label: "Outstanding", count: summary.outstanding.count },
            { value: "pending", label: "Pending", count: summary.pending.count },
            { value: "due_soon", label: "Due soon", count: summary.dueSoon.count },
            { value: "overdue", label: "Overdue", count: summary.overdue.count },
            { value: "paid", label: "Paid" },
            { value: "void", label: "Void" },
          ]}
        />
        <FilterBar className="2xl:w-auto">
          <MonthFilter />
          <SearchBox placeholder="Invoice #, name, phone…" className="sm:w-72" />
        </FilterBar>
      </div>

      <Card className="overflow-hidden">

        {data.items.length === 0 ? (
          <EmptyState
            icon={<Receipt />}
            title={tab === "overdue" ? "Nothing overdue" : "No invoices found"}
            description={tab === "overdue" ? "Every open invoice is still within its due date." : "Invoices are created automatically on each subscriber's billing day."}
          />
        ) : (
          <>
            <InvoiceTable
              invoices={data.items}
              currency={currency}
              today={today}
              warningDays={warningDays}
              chargesBySubscriber={chargesBySubscriber}
            />
            <Pagination page={data.page} pages={data.pages} total={data.total} label="invoices" />
          </>
        )}
      </Card>
    </>
  );
}
