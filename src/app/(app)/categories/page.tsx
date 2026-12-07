import type { Metadata } from "next";
import { CategoriesView } from "@/components/categories/categories-view";
import { listCategories } from "@/server/queries/categories";
import { getCompanyDTO } from "@/server/queries/company";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const [categories, company] = await Promise.all([listCategories(), getCompanyDTO()]);
  return <CategoriesView categories={categories} currency={company.currency} />;
}
