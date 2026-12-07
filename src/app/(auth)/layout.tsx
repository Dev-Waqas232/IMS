import { Wifi } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCompanyDTO } from "@/server/queries/company";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const company = await getCompanyDTO().catch(() => ({ name: "ISP Manager", logo: "" }));
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-accent/15 blur-3xl" />
      </div>
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-accent text-white shadow-lg shadow-primary/25">
            {company.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={company.logo} alt="" className="h-full w-full bg-white object-contain" />
            ) : (
              <Wifi className="h-5 w-5" />
            )}
          </div>
          <p className="text-sm font-medium text-muted">{company.name}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
