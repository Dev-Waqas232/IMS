import { ArrowDownRight, ArrowUpRight, Banknote, CalendarRange, PiggyBank, Receipt, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { RevenueChart } from "@/components/charts/revenue-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader, Table, Td, Th, rowClass } from "@/components/ui/misc";
import { FilterBar, FilterSelect } from "@/components/ui/url-controls";
import { StatCard } from "@/components/ui/stat-card";
import { formatMoney, formatMonth } from "@/lib/format";
import { getCompanyDTO } from "@/server/queries/company";
import { currentMRR, monthlySeries, revenueByPlan } from "@/server/queries/reports";

export const metadata: Metadata = { title: "Revenue" };

const RANGES = [6, 12, 24];

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  const sp = await searchParams;
  const months = RANGES.includes(Number(sp.months)) ? Number(sp.months) : 12;
  const [series, byPlan, mrr, company] = await Promise.all([
    monthlySeries(months),
    revenueByPlan(months),
    currentMRR(),
    getCompanyDTO(),
  ]);
  const c = company.currency;
  const totals = series.reduce(
    (a, m) => ({ billed: a.billed + m.billed, collected: a.collected + m.collected, expenses: a.expenses + m.expenses }),
    { billed: 0, collected: 0, expenses: 0 },
  );
  const profit = totals.collected - totals.expenses;
  const thisMonth = series[series.length - 1];
  const lastMonth = series[series.length - 2];
  const growth = lastMonth && lastMonth.collected > 0 ? ((thisMonth.collected - lastMonth.collected) / lastMonth.collected) * 100 : null;
  const collectionRate = totals.billed > 0 ? (totals.collected / totals.billed) * 100 : 0;
  const maxPlan = Math.max(1, ...byPlan.map((p) => p.billed));

  return (
    <>
      <PageHeader
        icon={<TrendingUp />}
        title="Revenue"
        description={`Cash collected against billing and expenses over the last ${months} months.`}
        actions={
          <FilterBar className="sm:w-auto">
            <FilterSelect
              param="months"
              allLabel="Last 12 months"
              icon={<CalendarRange />}
              options={[
                { value: "6", label: "Last 6 months" },
                { value: "24", label: "Last 24 months" },
              ]}
            />
          </FilterBar>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label={`Collected (${months} mo)`} value={formatMoney(totals.collected, c)} sub={`${collectionRate.toFixed(0)}% of ${formatMoney(totals.billed, c)} billed`} icon={<Banknote />} accent="green" />
        <StatCard index={1} label={`Expenses (${months} mo)`} value={formatMoney(totals.expenses, c)} icon={<Receipt />} accent="red" />
        <StatCard index={2} label={`Net profit (${months} mo)`} value={formatMoney(profit, c)} sub={totals.collected > 0 ? `${((profit / totals.collected) * 100).toFixed(0)}% margin` : undefined} icon={<PiggyBank />} accent={profit >= 0 ? "primary" : "red"} />
        <StatCard
          index={3}
          label="MRR (active subscribers)"
          value={formatMoney(mrr, c)}
          sub={
            growth === null ? (
              "Monthly recurring revenue"
            ) : (
              <span className={growth >= 0 ? "inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400" : "inline-flex items-center gap-0.5 text-rose-500"}>
                {growth >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {Math.abs(growth).toFixed(1)}% collections vs last month
              </span>
            )
          }
          icon={<TrendingUp />}
          accent="copper"
        />
      </div>

      <Card hover className="mb-6">
        <CardHeader icon={<TrendingUp />} title="Monthly overview" description={`Last ${months} months · hover a month for details`} />
        <div className="p-5">
          <RevenueChart data={series} currency={c} height={280} />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card hover className="overflow-hidden lg:col-span-3">
          <CardHeader icon={<CalendarRange />} title="Month by month" />
          <Table>
            <thead>
              <tr>
                <Th icon={<CalendarRange />}>Month</Th>
                <Th align="right">Billed</Th>
                <Th align="right" icon={<Banknote />}>
                  Collected
                </Th>
                <Th align="right" icon={<Receipt />}>
                  Expenses
                </Th>
                <Th align="right" icon={<PiggyBank />}>
                  Profit
                </Th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((m) => (
                <tr key={m.month} className={rowClass}>
                  <Td className="font-medium">{formatMonth(m.month)}</Td>
                  <Td className="text-right tabular-nums text-muted">{formatMoney(m.billed, c)}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(m.collected, c)}</Td>
                  <Td className="text-right tabular-nums text-muted">{formatMoney(m.expenses, c)}</Td>
                  <Td className={`text-right font-medium tabular-nums ${m.profit < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {formatMoney(m.profit, c)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>

        <Card hover className="h-fit lg:col-span-2">
          <CardHeader icon={<PiggyBank />} title="By plan" description={`Billed vs collected, last ${months} months`} />
          <div className="space-y-4 p-5">
            {byPlan.length === 0 && <p className="text-sm text-muted">No invoices yet.</p>}
            {byPlan.map((p) => (
              <div key={p._id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-fg">{p._id}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {formatMoney(p.collected, c)} / {formatMoney(p.billed, c)}
                  </span>
                </div>
                <div className="relative h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-accent/40 dark:bg-accent/45" style={{ width: `${(p.billed / maxPlan) * 100}%` }} />
                  <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(p.collected / maxPlan) * 100}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted">{p.invoices} invoices</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
