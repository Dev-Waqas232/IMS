"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsLeft, CreditCard, LayoutDashboard, LogOut, Menu, Package, Receipt, Settings, Tags, TrendingUp, Users, Wifi, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/subscribers", label: "Subscribers", icon: Users },
  { href: "/plans", label: "Plans", icon: Package },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/charges", label: "Charges", icon: Wrench },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/revenue", label: "Revenue", icon: TrendingUp },
  { href: "/settings", label: "Settings", icon: Settings },
];

/** Sidebar collapsed state persisted in localStorage (per browser). */
const SIDEBAR_KEY = "ims.sidebar";
const sidebarListeners = new Set<() => void>();
const sidebarStore = {
  get: () => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
    } catch {
      return false;
    }
  },
  set: (collapsed: boolean) => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
    } catch {}
    sidebarListeners.forEach((l) => l());
  },
  subscribe: (l: () => void) => {
    sidebarListeners.add(l);
    return () => sidebarListeners.delete(l);
  },
};

type Props = {
  children: ReactNode;
  admin: { name: string; email: string; avatar: string };
  company: { name: string; logo: string };
};

function Brand({ company, collapsed }: { company: Props["company"]; collapsed?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-sm">
        {company.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={company.logo} alt="" className="h-full w-full bg-white object-contain" />
        ) : (
          <Wifi className="h-4 w-4" />
        )}
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-fg">{company.name}</p>
          <p className="text-[11px] text-muted">ISP Manager</p>
        </div>
      )}
    </div>
  );
}

function NavLinks({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            className={cn(
              "group/nav relative flex h-10 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150",
              active ? "text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
              collapsed && "justify-center px-0",
            )}
          >
            {active && (
              <motion.span
                layoutId="nav-active"
                className="absolute inset-0 rounded-xl bg-primary-soft ring-1 ring-inset ring-primary/15"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <Icon className="relative h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover/nav:scale-110" />
            {!collapsed && <span className="relative">{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function UserMenu({ admin }: { admin: Props["admin"] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const logout = async () => {
    await api.post("/auth/logout").catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex cursor-pointer items-center gap-2 rounded-xl p-1 pr-2 transition-colors hover:bg-surface-2">
        <Avatar name={admin.name} src={admin.avatar} size={30} />
        <span className="hidden max-w-32 truncate pr-1 text-sm font-medium text-fg sm:block">{admin.name}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-11 z-40 w-60 origin-top-right rounded-2xl border border-border bg-surface p-1.5 shadow-lift"
          >
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-medium text-fg">{admin.name}</p>
              <p className="truncate text-xs text-muted">{admin.email}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <Link
              href="/settings?tab=profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-fg transition-colors hover:bg-surface-2"
            >
              <Settings className="h-4 w-4 text-muted" /> Profile & settings
            </Link>
            <button onClick={logout} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppShell({ children, admin, company }: Props) {
  const collapsed = useSyncExternalStore(sidebarStore.subscribe, sidebarStore.get, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const toggle = () => sidebarStore.set(!collapsed);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 248 }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-surface lg:flex"
      >
        <div className={cn("flex h-16 items-center px-4", collapsed && "justify-center px-0")}>
          <Brand company={company} collapsed={collapsed} />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2">
          <NavLinks collapsed={collapsed} />
        </div>
        <div className="border-t border-border p-3">
          <button
            onClick={toggle}
            className={cn(
              "flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg",
              collapsed && "justify-center px-0",
            )}
          >
            <motion.span animate={{ rotate: collapsed ? 180 : 0 }}>
              <ChevronsLeft className="h-4 w-4" />
            </motion.span>
            {!collapsed && "Collapse"}
          </button>
        </div>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-[var(--overlay)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 400, damping: 40 }}
              className="absolute inset-y-0 left-0 flex w-64 flex-col bg-surface shadow-xl"
            >
              <div className="flex h-16 items-center justify-between px-4">
                <Brand company={company} />
                <button onClick={() => setMobileOpen(false)} className="rounded-xl p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg" aria-label="Close menu">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="px-3 py-2">
                <NavLinks onNavigate={() => setMobileOpen(false)} />
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileOpen(true)} className="rounded-xl p-2 text-muted transition-colors hover:bg-surface-2 hover:text-fg lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <Brand company={company} collapsed />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <UserMenu admin={admin} />
          </div>
        </header>
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
