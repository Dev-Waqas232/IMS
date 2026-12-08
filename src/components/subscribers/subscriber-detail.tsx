"use client";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Banknote, CalendarClock, FileText, Hash, Mail, MapPin, Pencil, Phone, Plus, Power, PowerOff, Receipt, Wallet, WalletCards, Wrench, IdCard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { InvoiceTable } from "@/components/billing/invoice-table";
import { ChargeForm } from "@/components/charges/charge-form";
import { ChargePaymentModal } from "@/components/charges/charge-payment-modal";
import { AddCreditModal } from "@/components/subscribers/add-credit-modal";
import { SubscriberForm } from "@/components/subscribers/subscriber-form";
import { SubscriberStatusBadge } from "@/components/subscribers/subscriber-status";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { ChargeDTO, CreditEntryDTO, InvoiceDTO, PlanDTO, SubscriberDTO } from "@/types";

export function SubscriberDetail({
  subscriber: s,
  invoices,
  creditEntries,
  charges,
  totals,
  plans,
  currency,
  categories,
  warningDays,
  today,
}: {
  subscriber: SubscriberDTO;
  invoices: InvoiceDTO[];
  creditEntries: CreditEntryDTO[];
  charges: ChargeDTO[];
  totals: { billed: number; paid: number; balance: number; charges: number };
  plans: PlanDTO[];
  currency: string;
  categories: string[];
  warningDays: number;
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const [addingCharge, setAddingCharge] = useState(false);
  const [payingCharge, setPayingCharge] = useState<ChargeDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const setStatus = async (status: SubscriberDTO["status"]) => {
    setBusy(true);
    try {
      const { data: res } = await api.patch(`/subscribers/${s.id}/status`, { status });
      toast.success(
        status === "active"
          ? res.rolled
            ? `Service activated · period runs to ${formatDate(res.nextBillingDate)}`
            : "Subscriber activated"
          : `Subscriber ${status}`,
      );
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const withSub = invoices.map((i) => ({ ...i, subscriber: { id: s.id, name: s.name, phone: s.phone } }));

  return (
    <>
      <Link href="/subscribers" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Subscribers
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={s.name} size={56} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-fg">{s.name}</h1>
              <SubscriberStatusBadge status={s.status} />
            </div>
            <p className="text-sm text-muted">
              {s.plan?.name ?? "No plan"} · customer since {formatDate(s.startDate)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${s.phone}`}>
            <Button variant="outline">
              <Phone className="h-4 w-4" /> Call
            </Button>
          </a>
          {s.status === "active" ? (
            <Button variant="outline" onClick={() => setStatus("suspended")} loading={busy}>
              <PowerOff className="h-4 w-4" /> Suspend
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStatus("active")} loading={busy}>
              <Power className="h-4 w-4" /> Activate service
            </Button>
          )}
          <Button variant="outline" onClick={() => setCrediting(true)}>
            <WalletCards className="h-4 w-4" /> Add credit
          </Button>
          <Button onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          index={0}
          label="Outstanding balance"
          value={formatMoney(totals.balance, currency)}
          sub={
            totals.charges > 0
              ? `${formatMoney(totals.charges, currency)} of it one-off charges`
              : s.credit > 0
                ? `${formatMoney(s.credit, currency)} credit in hand`
                : undefined
          }
          icon={<Wallet />}
          accent={totals.balance > 0 ? "red" : s.credit > 0 ? "primary" : "green"}
        />
        <StatCard index={1} label="Total billed" value={formatMoney(totals.billed, currency)} icon={<Receipt />} accent="primary" />
        <StatCard index={2} label="Total paid" value={formatMoney(totals.paid, currency)} icon={<FileText />} accent="green" />
        <StatCard
          index={3}
          label="Next bill"
          value={s.status === "active" ? formatDate(s.nextBillingDate) : "Paused"}
          sub={s.plan ? formatMoney(s.plan.price, currency) : undefined}
          icon={<CalendarClock />}
          accent="copper"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card hover className="h-fit">
          <CardHeader icon={<IdCard />} title="Details" />
          <dl className="space-y-3 p-5 text-sm">
            <Row icon={<Phone />} label="Phone" value={s.phone} />
            <Row icon={<Mail />} label="Email" value={s.email} />
            <Row icon={<IdCard />} label="CNIC / ID" value={s.cnic} />
            <Row icon={<Hash />} label="Connection ID" value={s.connectionId} />
            <Row icon={<MapPin />} label="Address" value={[s.address, s.area].filter(Boolean).join(", ")} />
            {s.notes && (
              <div className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
                <p className="mb-1 font-medium text-fg">Notes</p>
                <p className="whitespace-pre-wrap">{s.notes}</p>
              </div>
            )}
          </dl>
          {creditEntries.length > 0 && (
            <div className="border-t border-border p-5">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Credit activity</h4>
                <span className="text-xs font-medium text-primary">{formatMoney(s.credit, currency)} in hand</span>
              </div>
              <ul className="space-y-2.5">
                {creditEntries.slice(0, 8).map((e) => {
                  const inflow = e.kind !== "applied";
                  return (
                    <li key={e.id} className="flex items-start gap-2.5 text-xs">
                      <span
                        className={
                          inflow
                            ? "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
                            : "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted"
                        }
                      >
                        {inflow ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-fg">
                          {e.kind === "in"
                            ? "Advance received"
                            : e.kind === "returned"
                              ? `Returned from ${e.invoiceNumber || "invoice"}`
                              : `Applied to ${e.invoiceNumber || "invoice"}`}
                        </span>
                        <span className="block text-muted">
                          {formatDate(e.date)}
                          {e.kind === "in" && ` · ${PAYMENT_METHOD_LABELS[e.method] ?? e.method}`}
                          {e.kind === "returned" && " · Payment deleted"}
                        </span>
                      </span>
                      <span className={inflow ? "tabular-nums text-primary" : "tabular-nums text-muted"}>
                        {inflow ? "+" : "−"}
                        {formatMoney(e.amount, currency)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Charges"
            description="Routers, cable, installation work — separate from the monthly bill"
            action={
              <Button variant="outline" size="sm" onClick={() => setAddingCharge(true)}>
                <Plus className="h-4 w-4" /> Add charge
              </Button>
            }
          />
          {charges.length === 0 ? (
            <EmptyState
              icon={<Wrench />}
              title="No charges"
              description="Bill them for hardware or an installation job, paid on the spot or alongside their monthly bill."
            />
          ) : (
            <ul className="divide-y divide-border">
              {charges.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      c.balance > 0 ? "bg-rose-500/10 text-rose-600 dark:text-rose-400" : "bg-surface-2 text-muted"
                    }`}
                  >
                    <Wrench className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{c.title}</span>
                    <span className="block text-xs text-muted">
                      {formatDate(c.date)} · {formatMoney(c.amountPaid, currency)} of{" "}
                      {formatMoney(c.amount, currency)} paid
                      {c.status === "void" && " · void"}
                    </span>
                  </span>
                  {c.balance > 0 ? (
                    <>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                        {formatMoney(c.balance, currency)}
                      </span>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => setPayingCharge(c)} title="Record payment">
                        <Banknote className="h-4 w-4 text-primary" />
                      </Button>
                    </>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {c.status === "void" ? "Void" : "Clear"}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Invoices" description={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"}`} />
          {invoices.length === 0 ? (
            <EmptyState icon={<Receipt />} title="No invoices yet" description="Invoices appear here when a billing cycle starts." />
          ) : (
            <InvoiceTable
              invoices={withSub}
              currency={currency}
              today={today}
              warningDays={warningDays}
              showSubscriber={false}
              chargesBySubscriber={{ [s.id]: charges.filter((c) => c.balance > 0) }}
            />
          )}
        </Card>
      </div>

      <AddCreditModal
        subscriber={crediting ? s : null}
        currency={currency}
        today={today}
        onClose={() => setCrediting(false)}
      />
      <ChargeForm
        open={addingCharge}
        subscribers={[s]}
        defaultSubscriber={s.id}
        categories={categories}
        currency={currency}
        today={today}
        onClose={() => setAddingCharge(false)}
      />
      <ChargePaymentModal charge={payingCharge} currency={currency} today={today} onClose={() => setPayingCharge(null)} />
      <SubscriberForm open={editing} subscriber={s} onClose={() => setEditing(false)} plans={plans} today={today} />
    </>
  );
}

function Row({ icon, label, value }: { icon: ReactNode; label: string; value?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="break-words text-fg">{value || "—"}</dd>
      </div>
    </div>
  );
}
