"use client";
import { Ban, Banknote, CalendarClock, Eye, Hash, RotateCcw, User, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InvoiceDetailModal } from "@/components/billing/invoice-detail-modal";
import { InvoiceStatusBadge } from "@/components/billing/invoice-status";
import { PaymentModal } from "@/components/billing/payment-modal";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { Table, Td, Th, rowClass } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { formatDate, formatMoney, formatShortDate } from "@/lib/format";
import { lastPaymentDate } from "@/lib/billing";
import type { ChargeDTO, InvoiceDTO } from "@/types";

/** Paid invoices have no due date worth showing — show when they were settled instead. */
function DueCell({ invoice }: { invoice: InvoiceDTO }) {
  const paidOn = invoice.status === "paid" ? lastPaymentDate(invoice.payments) : null;
  if (invoice.status === "void") return <span className="text-muted">—</span>;
  if (paidOn) {
    return (
      <span className="text-emerald-600 dark:text-emerald-400">
        {formatDate(paidOn)}
        <span className="block text-[11px] text-muted">Paid</span>
      </span>
    );
  }
  return <span>{formatDate(invoice.dueDate)}</span>;
}

export function InvoiceTable({
  invoices,
  currency,
  today,
  warningDays,
  showSubscriber = true,
  chargesBySubscriber = {},
}: {
  invoices: InvoiceDTO[];
  currency: string;
  today: string;
  warningDays: number;
  showSubscriber?: boolean;
  /** Open one-off charges per subscriber id, so extra money can be pointed at them. */
  chargesBySubscriber?: Record<string, ChargeDTO[]>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [paying, setPaying] = useState<InvoiceDTO | null>(null);
  const [viewing, setViewing] = useState<InvoiceDTO | null>(null);
  const [voiding, setVoiding] = useState<InvoiceDTO | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [busy, setBusy] = useState(false);

  const doVoid = async () => {
    if (!voiding) return;
    setBusy(true);
    try {
      await api.post(`/invoices/${voiding.id}/void`, { reason: voidReason });
      toast.success("Invoice voided");
      setVoiding(null);
      setVoidReason("");
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (inv: InvoiceDTO) => {
    try {
      await api.delete(`/invoices/${inv.id}/void`);
      toast.success("Invoice restored");
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  return (
    <>
      <Table minWidth={900}>
        <thead>
          <tr>
            <Th icon={<Hash />}>Invoice</Th>
            {showSubscriber && <Th icon={<User />}>Subscriber</Th>}
            <Th icon={<CalendarClock />}>Period</Th>
            <Th align="right">Amount</Th>
            <Th align="right" icon={<Wallet />}>
              Balance
            </Th>
            <Th>Due / paid</Th>
            <Th>Status</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id} className={rowClass}>
              <Td>
                <button onClick={() => setViewing(inv)} className="font-mono text-xs font-medium text-fg transition-colors hover:text-primary hover:underline">
                  {inv.number}
                </button>
                <p className="text-xs text-muted">{inv.planName}</p>
              </Td>
              {showSubscriber && (
                <Td>
                  {inv.subscriber ? (
                    <Link href={`/subscribers/${inv.subscriber.id}`} className="font-medium hover:text-primary">
                      {inv.subscriber.name}
                    </Link>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                  {inv.subscriber?.phone && <p className="text-xs text-muted">{inv.subscriber.phone}</p>}
                </Td>
              )}
              <Td className="whitespace-nowrap text-xs text-muted">
                {formatShortDate(inv.periodStart)} – {formatShortDate(inv.periodEnd)}
              </Td>
              <Td className="text-right font-medium tabular-nums">{formatMoney(inv.amount, currency)}</Td>
              <Td className="text-right tabular-nums">
                {inv.balance > 0 ? <span className="font-medium">{formatMoney(inv.balance, currency)}</span> : <span className="text-muted">—</span>}
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <DueCell invoice={inv} />
              </Td>
              <Td>
                <InvoiceStatusBadge invoice={inv} today={today} warningDays={warningDays} />
              </Td>
              <Td className="text-right">
                <div className="flex justify-end gap-1 opacity-70 transition-opacity group-hover/row:opacity-100">
                  {inv.status !== "void" && inv.balance > 0 && (
                    <Button size="sm" variant="outline" onClick={() => setPaying(inv)}>
                      <Banknote className="h-3.5 w-3.5" /> Pay
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="Details" onClick={() => setViewing(inv)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  {inv.status === "void" ? (
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Restore" onClick={() => restore(inv)}>
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  ) : (
                    inv.amountPaid === 0 && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-rose-600" title="Void" onClick={() => setVoiding(inv)}>
                        <Ban className="h-4 w-4" />
                      </Button>
                    )
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>

      <PaymentModal
        invoice={paying}
        charges={paying?.subscriber ? (chargesBySubscriber[paying.subscriber.id] ?? []) : []}
        currency={currency}
        today={today}
        onClose={() => setPaying(null)}
      />
      <InvoiceDetailModal invoice={viewing} currency={currency} today={today} warningDays={warningDays} onClose={() => setViewing(null)} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        onConfirm={doVoid}
        loading={busy}
        title="Void invoice?"
        confirmLabel="Void invoice"
        message={
          <>
            <span className="font-mono text-fg">{voiding?.number}</span> will be cancelled and excluded from outstanding
            and revenue totals. You can restore it later.
          </>
        }
      >
        <div className="mt-4">
          <Input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Reason (optional)" />
        </div>
      </ConfirmDialog>
    </>
  );
}
