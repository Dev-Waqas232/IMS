"use client";
import { ArrowLeft, CalendarClock, FileText, Hash, Mail, MapPin, Pencil, Phone, Power, PowerOff, Receipt, Wallet, IdCard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { InvoiceTable } from "@/components/billing/invoice-table";
import { SubscriberForm } from "@/components/subscribers/subscriber-form";
import { SubscriberStatusBadge } from "@/components/subscribers/subscriber-status";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Avatar, EmptyState } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import type { InvoiceDTO, PlanDTO, SubscriberDTO } from "@/types";

export function SubscriberDetail({
  subscriber: s,
  invoices,
  totals,
  plans,
  currency,
  warningDays,
  today,
}: {
  subscriber: SubscriberDTO;
  invoices: InvoiceDTO[];
  totals: { billed: number; paid: number; balance: number };
  plans: PlanDTO[];
  currency: string;
  warningDays: number;
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const setStatus = async (status: SubscriberDTO["status"]) => {
    setBusy(true);
    try {
      await api.patch(`/subscribers/${s.id}/status`, { status });
      toast.success(status === "active" ? "Subscriber activated" : `Subscriber ${status}`);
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
          {s.status === "active" ? (
            <Button variant="outline" onClick={() => setStatus("suspended")} loading={busy}>
              <PowerOff className="h-4 w-4" /> Suspend
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setStatus("active")} loading={busy}>
              <Power className="h-4 w-4" /> Activate
            </Button>
          )}
          <Button onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label="Outstanding balance" value={formatMoney(totals.balance, currency)} icon={<Wallet />} accent={totals.balance > 0 ? "red" : "green"} />
        <StatCard index={1} label="Total billed" value={formatMoney(totals.billed, currency)} icon={<Receipt />} accent="primary" />
        <StatCard index={2} label="Total paid" value={formatMoney(totals.paid, currency)} icon={<FileText />} accent="green" />
        <StatCard
          index={3}
          label="Next bill"
          value={s.status === "active" ? formatDate(s.nextBillingDate) : "Paused"}
          sub={`Billing day ${s.anchorDay}${s.plan ? ` · ${formatMoney(s.plan.price, currency)}` : ""}`}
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
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Invoices" description={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"}`} />
          {invoices.length === 0 ? (
            <EmptyState icon={<Receipt />} title="No invoices yet" description="Invoices appear here when a billing cycle starts." />
          ) : (
            <InvoiceTable invoices={withSub} currency={currency} today={today} warningDays={warningDays} showSubscriber={false} />
          )}
        </Card>
      </div>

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
