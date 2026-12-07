import { connectDB } from "@/lib/db";
import { Company } from "@/models/Company";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/models/Expense";
import type { CompanyDTO } from "@/types";

/** Returns the single company document, creating defaults if missing. */
export async function getCompany() {
  await connectDB();
  let company = await Company.findOne().lean();
  if (!company) {
    await Company.create({ name: "My ISP" });
    company = await Company.findOne().lean();
  }
  return company!;
}

export async function getCompanyDTO(): Promise<CompanyDTO> {
  const c = await getCompany();
  return {
    name: c.name,
    email: c.email ?? "",
    phone: c.phone ?? "",
    address: c.address ?? "",
    website: c.website ?? "",
    logo: c.logo ?? "",
    currency: c.currency ?? "PKR",
    dueDays: c.dueDays ?? 7,
    warningDays: c.warningDays ?? 3,
    invoicePrefix: c.invoicePrefix ?? "INV",
    expenseCategories:
      c.expenseCategories?.length ? [...c.expenseCategories] : [...DEFAULT_EXPENSE_CATEGORIES],
  };
}
