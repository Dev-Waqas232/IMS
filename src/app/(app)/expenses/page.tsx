import type { Metadata } from "next";
import { ExpensesView } from "@/components/expenses/expenses-view";
import { todayUTC } from "@/lib/dates";
import { getCompanyDTO } from "@/server/queries/company";
import { listExpenses } from "@/server/queries/expenses";

export const metadata: Metadata = { title: "Expenses" };

type SP = Promise<{ month?: string; category?: string; q?: string; page?: string }>;

export default async function ExpensesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [data, company] = await Promise.all([
    listExpenses({ month: sp.month, category: sp.category, q: sp.q, page: Number(sp.page) || 1 }),
    getCompanyDTO(),
  ]);
  return <ExpensesView data={data} categories={company.expenseCategories} currency={company.currency} today={todayUTC().toISOString()} filtered={!!(sp.month || sp.category || sp.q)} />;
}
