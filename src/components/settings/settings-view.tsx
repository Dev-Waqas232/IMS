"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Palette, Settings as SettingsIcon, UserCircle, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { CompanySettings } from "@/components/settings/company-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { TeamSettings } from "@/components/settings/team-settings";
import { PageHeader } from "@/components/ui/misc";
import { cn } from "@/lib/cn";
import type { AdminDTO, CompanyDTO } from "@/types";

const TABS = [
  { value: "company", label: "Company", icon: Building2 },
  { value: "profile", label: "Profile", icon: UserCircle },
  { value: "team", label: "Team", icon: Users },
  { value: "appearance", label: "Appearance", icon: Palette },
];

export function SettingsView({
  tab,
  me,
  company,
  admins,
}: {
  tab: string;
  me: { id: string; name: string; email: string; avatar: string };
  company: CompanyDTO;
  admins: AdminDTO[];
}) {
  const router = useRouter();
  const active = TABS.some((t) => t.value === tab) ? tab : "company";

  return (
    <>
      <PageHeader icon={<SettingsIcon />} title="Settings" description="Manage your company, account, team and preferences." />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="scrollbar-thin flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => router.replace(`/settings?tab=${value}`, { scroll: false })}
              className={cn(
                "relative flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active === value ? "text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              {active === value && (
                <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-xl bg-primary-soft ring-1 ring-inset ring-primary/15" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
              )}
              <Icon className="relative h-4 w-4" />
              <span className="relative">{label}</span>
            </button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.16 }}
            className="min-w-0"
          >
            {active === "company" && <CompanySettings company={company} />}
            {active === "profile" && <ProfileSettings me={me} />}
            {active === "team" && <TeamSettings admins={admins} meId={me.id} />}
            {active === "appearance" && <AppearanceSettings />}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}
