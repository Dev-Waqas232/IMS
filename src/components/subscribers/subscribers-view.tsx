"use client";
import { Banknote, CalendarClock, MoreHorizontal, Package, Pencil, Phone, Plus, Power, PowerOff, Trash2, UserX, Users, Wallet, WalletCards } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AddCreditModal } from "@/components/subscribers/add-credit-modal";
import { PaymentModal } from "@/components/billing/payment-modal";
import { SubscriberForm } from "@/components/subscribers/subscriber-form";
import { SubscriberStatusBadge } from "@/components/subscribers/subscriber-status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Avatar, EmptyState, PageHeader, Table, Td, Th, rowClass } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { FilterBar, FilterSelect, Pagination, SearchBox, Tabs } from "@/components/ui/url-controls";
import { api, apiError } from "@/lib/api";
import { isPastCutoff } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { ChargeDTO, InvoiceDTO, Paginated, PlanDTO, SubscriberDTO } from "@/types";

type Counts = { active: number; suspended: number; inactive: number; total: number };

export function SubscribersView({
  data,
  plans,
  counts,
  currency,
  today,
}: {
  data: Paginated<SubscriberDTO>;
  plans: PlanDTO[];
  counts: Counts;
  currency: string;
  today: string;
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<SubscriberDTO | null>(null);
  const [deleting, setDeleting] = useState<SubscriberDTO | null>(null);
  const [paying, setPaying] = useState<InvoiceDTO | null>(null);
  const [payingCharges, setPayingCharges] = useState<ChargeDTO[]>([]);
  const [crediting, setCrediting] = useState<SubscriberDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  const setStatus = async (s: SubscriberDTO, status: SubscriberDTO["status"]) => {
    try {
      const { data: res } = await api.patch(`/subscribers/${s.id}/status`, { status });
      toast.success(
        status === "active"
          ? `${s.name} activated${res.rolled ? ` · period runs to ${formatDate(res.nextBillingDate)}` : ""}`
          : `${s.name} marked ${status}`,
      );
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/subscribers/${deleting.id}`);
      toast.success("Subscriber deleted");
      setDeleting(null);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const activePlans = plans.filter((p) => p.isActive);
  const todayDate = new Date(today);

  return (
    <>
      <PageHeader
        icon={<Users />}
        title="Subscribers"
        description="Customers connected to your network and the plans they pay for."
        actions={
          <Button onClick={() => setCreating(true)} disabled={activePlans.length === 0} title={activePlans.length === 0 ? "Create an active plan first" : undefined}>
            <Plus className="h-4 w-4" /> Add subscriber
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          param="status"
          defaultValue=""
          tabs={[
            { value: "", label: "All", count: counts.total },
            { value: "active", label: "Active", count: counts.active },
            { value: "suspended", label: "Suspended", count: counts.suspended },
            { value: "inactive", label: "Inactive", count: counts.inactive },
          ]}
        />
        <FilterBar className="xl:w-auto">
          <FilterSelect
            param="plan"
            allLabel="All plans"
            icon={<Package />}
            options={plans.map((p) => ({ value: p.id, label: p.name }))}
          />
          <SearchBox placeholder="Name, phone, ID, area…" className="sm:w-72" />
        </FilterBar>
      </div>

      <Card className="overflow-hidden">

        {data.items.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={counts.total === 0 ? "No subscribers yet" : "No matches"}
            description={
              counts.total === 0
                ? activePlans.length === 0
                  ? "Create a plan first, then add your first subscriber."
                  : "Add your first subscriber. Their first invoice is generated automatically."
                : "Try a different search or filter."
            }
            action={
              counts.total === 0 && activePlans.length === 0 ? (
                <Link href="/plans">
                  <Button variant="outline">Go to plans</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th icon={<Users />}>Subscriber</Th>
                  <Th icon={<Package />}>Plan</Th>
                  <Th>Status</Th>
                  <Th icon={<CalendarClock />}>Next bill</Th>
                  <Th align="right" icon={<Wallet />}>
                    Balance
                  </Th>
                  <Th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((s, i) => {
                  // Red by name once the cutoff has arrived, so a scan down the
                  // list shows who to chase without reading columns. Same rule
                  // suspendUnpaid() cuts service off by, so the colour and the
                  // disconnection can never disagree.
                  const overdue = !!s.openInvoice && isPastCutoff(s.openInvoice, todayDate);
                  return (
                  <motion.tr
                    key={s.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className={rowClass}
                  >
                    <Td>
                      <Link href={`/subscribers/${s.id}`} className="group/link flex items-center gap-3">
                        <Avatar name={s.name} size={34} />
                        <div className="min-w-0">
                          <p
                            className={
                              overdue
                                ? "truncate font-semibold text-rose-600 transition-colors group-hover/link:text-rose-700 dark:text-rose-400 dark:group-hover/link:text-rose-300"
                                : "truncate font-medium transition-colors group-hover/link:text-primary"
                            }
                          >
                            {s.name}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {s.phone}
                            {s.connectionId && ` · ${s.connectionId}`}
                            {s.area && ` · ${s.area}`}
                          </p>
                        </div>
                      </Link>
                    </Td>
                    <Td>
                      <p className="font-medium">{s.plan?.name ?? "—"}</p>
                      {s.plan && <p className="text-xs text-muted">{formatMoney(s.plan.price, currency)}/mo</p>}
                    </Td>
                    <Td>
                      <SubscriberStatusBadge status={s.status} />
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      {s.status === "active" ? formatDate(s.nextBillingDate) : <span className="text-muted">Paused</span>}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {s.balance > 0 ? (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">{formatMoney(s.balance, currency)}</span>
                      ) : s.credit > 0 ? (
                        <span className="text-xs font-medium text-primary">{formatMoney(s.credit, currency)} credit</span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Clear</span>
                      )}
                    </Td>
                    <Td className="text-right">
                      <RowMenu
                        sub={s}
                        currency={currency}
                        onPay={
                          s.openInvoice
                            ? () => {
                                setPayingCharges(s.openCharges ?? []);
                                setPaying(s.openInvoice ?? null);
                              }
                            : undefined
                        }
                        onActivate={s.status !== "active" ? () => setStatus(s, "active") : undefined}
                        onCredit={() => setCrediting(s)}
                        onEdit={() => setEditing(s)}
                        onDelete={() => setDeleting(s)}
                        onStatus={(st) => setStatus(s, st)}
                      />
                    </Td>
                  </motion.tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} label="subscribers" />
          </>
        )}
      </Card>

      <PaymentModal
        invoice={paying}
        charges={payingCharges}
        currency={currency}
        today={today}
        onClose={() => setPaying(null)}
      />
      <AddCreditModal subscriber={crediting} currency={currency} today={today} onClose={() => setCrediting(null)} />
      <SubscriberForm open={creating} onClose={() => setCreating(false)} plans={activePlans} today={today} />
      <SubscriberForm open={!!editing} subscriber={editing} onClose={() => setEditing(null)} plans={plans} today={today} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Delete subscriber?"
        confirmLabel="Delete"
        message={
          <>
            <span className="font-medium text-fg">{deleting?.name}</span> and their unpaid invoices will be permanently
            deleted. Subscribers with payment history can&apos;t be deleted. Mark them inactive instead.
          </>
        }
      />
    </>
  );
}

function RowMenu({
  sub,
  currency,
  onPay,
  onActivate,
  onCredit,
  onEdit,
  onDelete,
  onStatus,
}: {
  sub: SubscriberDTO;
  currency: string;
  onPay?: () => void;
  onActivate?: () => void;
  onCredit: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (s: SubscriberDTO["status"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const item =
    "flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm " +
    "text-fg-soft transition-colors hover:bg-surface-2 hover:text-fg [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0";
  const act = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={ref} className="relative inline-block">
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setOpen((o) => !o)} aria-label="Actions">
        <MoreHorizontal className="h-4 w-4" />
      </Button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-9 z-20 w-56 origin-top-right rounded-2xl border border-border bg-surface p-1.5 text-fg shadow-lift"
          >
            {onPay ? (
              <button
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-primary-soft px-3 py-2.5 text-left transition-colors hover:brightness-95"
                onClick={act(onPay)}
              >
                <Banknote className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight text-primary">Record payment</span>
                  <span className="block text-[11px] leading-tight text-muted">
                    {formatMoney(sub.balance, currency)} outstanding
                  </span>
                </span>
              </button>
            ) : (
              <button className={item} onClick={act(onCredit)}>
                <WalletCards className="text-muted" /> Add credit
              </button>
            )}
            {onActivate && (
              <button
                className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-emerald-500/10 px-3 py-2.5 text-left transition-colors hover:brightness-95"
                onClick={act(onActivate)}
              >
                <Power className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight text-emerald-700 dark:text-emerald-400">
                    Activate service
                  </span>
                  <span className="block text-[11px] leading-tight text-muted">New period starts today</span>
                </span>
              </button>
            )}
            <div className="my-1.5 h-px bg-border" />
            <a className={item} href={`tel:${sub.phone}`} onClick={() => setOpen(false)}>
              <Phone className="text-muted" /> Call {sub.phone}
            </a>
            <div className="my-1.5 h-px bg-border" />
            <button className={item} onClick={act(onEdit)}>
              <Pencil className="text-muted" /> Edit
            </button>
            {sub.status === "active" && (
              <button className={item} onClick={act(() => onStatus("suspended"))}>
                <PowerOff className="text-amber-500" /> Suspend
              </button>
            )}
            {sub.status !== "inactive" && (
              <button className={item} onClick={act(() => onStatus("inactive"))}>
                <UserX className="text-muted" /> Mark inactive
              </button>
            )}
            <div className="my-1.5 h-px bg-border" />
            <button
              className={`${item} text-rose-600 hover:bg-rose-500/10 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-400`}
              onClick={act(onDelete)}
            >
              <Trash2 /> Delete
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
