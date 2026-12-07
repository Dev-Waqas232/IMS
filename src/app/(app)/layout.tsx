import { AppShell } from "@/components/app-shell";
import { requireAdminPage } from "@/lib/auth";
import { getCompanyDTO } from "@/server/queries/company";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [admin, company] = await Promise.all([requireAdminPage(), getCompanyDTO()]);
  return (
    <AppShell admin={admin} company={{ name: company.name, logo: company.logo }}>
      {children}
    </AppShell>
  );
}
