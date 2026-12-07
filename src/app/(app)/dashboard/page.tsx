import { AlertCircle, ArrowRight, Banknote, CircleDollarSign, Receipt, TrendingUp, Users, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceStatusBadge } from "@/components/billing/invoice-status";
import { RevenueChart } from "@/components/charts/revenue-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { requireAdminPage } from "@/lib/auth";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { todayUTC } from "@/lib/dates";
import { formatDate, formatMoney } from "@/lib/format";
import { getCompanyDTO } from "@/server/queries/company";
import { billingSummary, recentPayments, upcomingDue } from "@/server/queries/invoices";
import { currentMRR, monthlySeries } from "@/server/queries/reports";
import { subscriberCounts } from "@/server/queries/subscribers";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: process.env.APP_TIMEZONE || "Asia/Karachi" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const [admin, company, counts, summary, mrr, series, due, payments] = await Promise.all([
    requireAdminPage(),
    getCompanyDTO(),
    subscriberCounts(),
    billingSummary(),
    currentMRR(),
    monthlySeries(6),
    upcomingDue(6),
    recentPayments(6),
  ]);
  const c = company.currency;
  const today = todayUTC().toISOString();
  const thisMonth = series[series.length - 1];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">
          {greeting()}, {admin.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-muted">Here&apos;s how {company.name} is doing today.</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard index={0} label="Active subscribers" value={counts.active} sub={`${counts.suspended} suspended · ${counts.inactive} inactive`} icon={<Users />} accent="primary" />
        <StatCard index={1} label="MRR" value={formatMoney(mrr, c)} sub="From active plans" icon={<TrendingUp />} accent="copper" />
        <StatCard index={2} label="Collected this month" value={formatMoney(summary.collectedThisMonth.amount, c)} sub={`${summary.collectedThisMonth.count} payments`} icon={<Banknote />} accent="green" />
        <StatCard index={3} label="Outstanding" value={formatMoney(summary.outstanding.amount, c)} sub={`${summary.outstanding.count} open invoices`} icon={<Wallet />} accent="amber" />
        <StatCard index={4} label="Overdue" value={formatMoney(summary.overdue.amount, c)} sub={`${summary.overdue.count} invoices`} icon={<AlertCircle />} accent="red" />
        <StatCard index={5} label="Expenses this month" value={formatMoney(thisMonth?.expenses ?? 0, c)} sub={`Profit ${formatMoney(thisMonth?.profit ?? 0, c)}`} icon={<Receipt />} accent="gray" />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-3">
        <Card hover className="xl:col-span-2">
          <CardHeader
            icon={<TrendingUp />}
            title="Revenue vs expenses"
            description="Last 6 months"
            action={
              <Link href="/revenue" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Details <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="p-5">
            <RevenueChart data={series} currency={c} series={["collected", "expenses"]} />
          </div>
        </Card>

        <Card hover>
          <CardHeader
            icon={<AlertCircle />}
            title="Needs attention"
            description={`Overdue or due within ${company.warningDays} days`}
            action={
              <Link href="/billing?tab=outstanding" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          {due.length === 0 ? (
            <EmptyState icon={<CircleDollarSign />} title="All caught up" description="No invoices are overdue or due soon." />
          ) : (
            <ul className="divide-y divide-border">
              {due.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-primary-soft/40">
                  <div className="min-w-0">
                    <Link href={inv.subscriber ? `/subscribers/${inv.subscriber.id}` : "/billing"} className="block truncate text-sm font-medium text-fg hover:text-primary">
                      {inv.subscriber?.name ?? inv.number}
                    </Link>
                    <p className="text-xs tabular-nums text-muted">{formatMoney(inv.balance, c)} · due {formatDate(inv.dueDate)}</p>
                  </div>
                  <InvoiceStatusBadge invoice={inv} today={today} warningDays={company.warningDays} showDetail={false} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card hover>
        <CardHeader
          icon={<Banknote />}
          title="Recent payments"
          action={
            <Link href="/billing?tab=paid" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Billing <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />
        {payments.length === 0 ? (
          <EmptyState icon={<Banknote />} title="No payments yet" description="Payments you record on invoices show up here." />
        ) : (
          <ul className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {payments.map((p, i) => (
              <li key={`${p.invoiceId}-${i}`} className="flex items-center gap-3 border-border px-5 py-3 transition-colors hover:bg-primary-soft/40 sm:border-b">
                <Avatar name={p.subscriberName} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{p.subscriberName}</p>
                  <p className="text-xs text-muted">
                    {formatDate(p.date)} · {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">+{formatMoney(p.amount, c)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
