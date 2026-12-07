import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/settings-view";
import { requireAdminPage } from "@/lib/auth";
import { getCompanyDTO } from "@/server/queries/company";
import { listAdmins } from "@/server/queries/admins";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const [me, company, admins] = await Promise.all([requireAdminPage(), getCompanyDTO(), listAdmins()]);
  return <SettingsView tab={tab ?? "company"} me={me} company={company} admins={admins} />;
}
