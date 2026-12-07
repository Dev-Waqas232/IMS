"use client";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Database, Package, Pencil, Plus, Power, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlanForm } from "@/components/plans/plan-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { FilterBar, SearchBox, Tabs } from "@/components/ui/url-controls";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import type { PlanDTO } from "@/types";

type Counts = { total: number; active: number; inactive: number };

export function PlansView({
  plans,
  counts,
  currency,
  filtered,
}: {
  plans: PlanDTO[];
  counts: Counts;
  currency: string;
  filtered: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<PlanDTO | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<PlanDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleActive = async (p: PlanDTO) => {
    try {
      await api.patch(`/plans/${p.id}`, { isActive: !p.isActive });
      toast.success(p.isActive ? "Plan deactivated" : "Plan activated");
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/plans/${deleting.id}`);
      toast.success("Plan deleted");
      setDeleting(null);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        icon={<Package />}
        title="Internet plans"
        description="Packages your subscribers can buy. Price changes apply from each subscriber's next billing cycle."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New plan
          </Button>
        }
      />

      {counts.total > 0 && (
        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <Tabs
            param="status"
            defaultValue=""
            tabs={[
              { value: "", label: "All", count: counts.total },
              { value: "active", label: "Active", count: counts.active },
              { value: "inactive", label: "Inactive", count: counts.inactive },
            ]}
          />
          <FilterBar className="xl:w-auto">
            <SearchBox placeholder="Plan name or description…" className="sm:w-80" />
          </FilterBar>
        </div>
      )}

      {plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Package />}
            title={filtered ? "No plans match" : "No plans yet"}
            description={
              filtered
                ? "Try another search or switch tabs."
                : "Create your first internet package to start adding subscribers."
            }
            action={
              filtered ? undefined : (
                <Button onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> Create plan
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <Card hover className={cn("sheen group flex h-full flex-col overflow-hidden p-5", !p.isActive && "opacity-70")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-fg">{p.name}</h3>
                    <p className="mt-0.5 line-clamp-2 min-h-[2.5em] text-xs text-muted">{p.description || "No description"}</p>
                  </div>
                  <Badge tone={p.isActive ? "green" : "gray"} dot>
                    {p.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="bg-gradient-to-br from-fg to-primary bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
                    {formatMoney(p.price, currency)}
                  </span>
                  <span className="text-sm text-muted">/ month</span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-surface-2 p-2.5 transition-colors duration-200 group-hover:bg-primary-soft/60">
                    <ArrowDown className="mb-1 h-3.5 w-3.5 text-primary" />
                    <p className="font-semibold text-fg">{p.downloadMbps} Mbps</p>
                    <p className="text-muted">Down</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-2.5 transition-colors duration-200 group-hover:bg-primary-soft/60">
                    <ArrowUp className="mb-1 h-3.5 w-3.5 text-primary" />
                    <p className="font-semibold text-fg">{p.uploadMbps} Mbps</p>
                    <p className="text-muted">Up</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-2.5 transition-colors duration-200 group-hover:bg-primary-soft/60">
                    <Database className="mb-1 h-3.5 w-3.5 text-primary" />
                    <p className="font-semibold text-fg">{p.dataCapGB == null ? "Unlimited" : `${p.dataCapGB} GB`}</p>
                    <p className="text-muted">Data</p>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4 mt-5">
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <Users className="h-3.5 w-3.5" /> {p.subscriberCount} subscriber{p.subscriberCount === 1 ? "" : "s"}
                  </span>
                  <div className="flex gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon" className="h-8 w-8" title={p.isActive ? "Deactivate" : "Activate"} onClick={() => toggleActive(p)}>
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit" onClick={() => setEditing(p)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-rose-600" title="Delete" onClick={() => setDeleting(p)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <PlanForm open={creating} onClose={() => setCreating(false)} currency={currency} />
      <PlanForm open={!!editing} plan={editing} onClose={() => setEditing(null)} currency={currency} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Delete plan?"
        confirmLabel="Delete"
        message={
          <>
            <span className="font-medium text-fg">{deleting?.name}</span> will be permanently deleted. Plans assigned to
            subscribers can&apos;t be deleted. Deactivate them instead.
          </>
        }
      />
    </>
  );
}
