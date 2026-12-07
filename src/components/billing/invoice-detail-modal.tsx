"use client";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { InvoiceStatusBadge } from "@/components/billing/invoice-status";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { PAYMENT_METHOD_LABELS, lastPaymentDate } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { InvoiceDTO } from "@/types";

export function InvoiceDetailModal({
  invoice,
  currency,
  today,
  warningDays,
  onClose,
}: {
  invoice: InvoiceDTO | null;
  currency: string;
  today: string;
  warningDays: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [removing, setRemoving] = useState<string | null>(null);

  const removePayment = async (paymentId: string) => {
    if (!invoice) return;
    setRemoving(paymentId);
    try {
      const { data } = await api.delete<{ returnedToCredit?: number }>(
        `/invoices/${invoice.id}/payments/${paymentId}`,
      );
      const returned = data?.returnedToCredit ?? 0;
      toast.success(
        returned > 0
          ? `Payment removed · ${formatMoney(returned, currency)} returned to credit`
          : "Payment removed",
      );
      onClose();
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setRemoving(null);
    }
  };

  const paidOn = invoice && invoice.status === "paid" ? lastPaymentDate(invoice.payments) : null;

  return (
    <Modal open={!!invoice} onClose={onClose} title={invoice?.number ?? "Invoice"} size="lg">
      {invoice && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              {invoice.subscriber ? (
                <Link href={`/subscribers/${invoice.subscriber.id}`} className="text-sm font-semibold text-fg hover:text-primary" onClick={onClose}>
                  {invoice.subscriber.name}
                </Link>
              ) : (
                <p className="text-sm font-semibold text-fg">Deleted subscriber</p>
              )}
              <p className="text-xs text-muted">
                {invoice.planName} · {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
              </p>
            </div>
            <InvoiceStatusBadge invoice={invoice} today={today} warningDays={warningDays} />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Amount", formatMoney(invoice.amount, currency)],
              ["Paid", formatMoney(invoice.amountPaid, currency)],
              ["Balance", formatMoney(invoice.balance, currency)],
              paidOn ? ["Paid on", formatDate(paidOn)] : ["Due date", formatDate(invoice.dueDate)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-2 p-3">
                <p className="text-xs text-muted">{k}</p>
                <p className="mt-0.5 text-sm font-semibold text-fg">{v}</p>
              </div>
            ))}
          </div>

          {invoice.status === "void" && invoice.voidReason && (
            <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">Void reason: {invoice.voidReason}</p>
          )}

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Payments</h4>
            {invoice.payments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted">No payments recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {invoice.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-fg">{formatMoney(p.amount, currency)}</p>
                      <p className="truncate text-xs text-muted">
                        {formatDate(p.date)} · {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                        {p.reference && ` · ${p.reference}`}
                        {p.note && ` · ${p.note}`}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-rose-600"
                      title="Remove payment"
                      loading={removing === p.id}
                      onClick={() => removePayment(p.id)}
                    >
                      {removing !== p.id && <Trash2 className="h-4 w-4" />}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
