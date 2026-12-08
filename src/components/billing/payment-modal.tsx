"use client";
import { Package, WalletCards } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { DateField } from "@/components/ui/date-picker";
import { SelectMenu } from "@/components/ui/select-menu";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { capAllocations, PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { ChargeDTO, InvoiceDTO } from "@/types";

export function PaymentModal({
  invoice,
  currency,
  today,
  charges = [],
  onClose,
}: {
  invoice: InvoiceDTO | null;
  currency: string;
  today: string;
  /** The customer's open one-off charges, offered as a home for any extra money. */
  charges?: ChargeDTO[];
  onClose: () => void;
}) {
  return (
    <Modal open={!!invoice} onClose={onClose} title="Record payment" description={invoice ? `${invoice.number} · ${invoice.subscriber?.name ?? ""}` : ""} size="sm">
      {invoice && (
        <PaymentForm
          key={invoice.id}
          invoice={invoice}
          currency={currency}
          today={today}
          charges={charges}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function PaymentForm({
  invoice,
  currency,
  today,
  charges,
  onClose,
}: {
  invoice: InvoiceDTO;
  currency: string;
  today: string;
  charges: ChargeDTO[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState(String(invoice.balance));
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(today.slice(0, 10));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const overpay = Math.max(0, Number(amount || 0) - invoice.balance);
  // Which charges the admin wants the extra to go to, in the order they picked.
  const [picked, setPicked] = useState<string[]>([]);
  const open = charges.filter((c) => c.balance > 0);
  const allocations = picked
    .map((id) => open.find((c) => c.id === id))
    .filter((c): c is ChargeDTO => !!c)
    .map((c) => ({ charge: c.id, amount: c.balance }));
  const { capped, leftover } = capAllocations(overpay, allocations);
  const takenByCharges = capped.reduce((a, c) => a + c.amount, 0);
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post(`/invoices/${invoice.id}/payments`, {
        amount: Number(amount),
        method,
        date,
        reference,
        note,
        allocations,
      });
      const base =
        data.excess > 0
          ? `Payment recorded · ${formatMoney(data.excess, currency)} kept as credit${
              data.invoicesSettled ? ` · ${data.invoicesSettled} more invoice${data.invoicesSettled === 1 ? "" : "s"} settled` : ""
            }`
          : data.status === "paid"
            ? "Invoice fully paid"
            : "Partial payment recorded";
      const withCharges =
        data.toCharges > 0
          ? `${base} · ${formatMoney(data.toCharges, currency)} to charges`
          : base;
      toast.success(
        data.reactivated ? `${withCharges} · service reactivated, new period started` : withCharges,
      );
      onClose();
      router.refresh();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-xs">
        <div>
          <p className="text-muted">Invoice</p>
          <p className="font-semibold text-fg">{formatMoney(invoice.amount, currency)}</p>
        </div>
        <div>
          <p className="text-muted">Paid</p>
          <p className="font-semibold text-fg">{formatMoney(invoice.amountPaid, currency)}</p>
        </div>
        <div>
          <p className="text-muted">Balance</p>
          <p className="font-semibold text-primary">{formatMoney(invoice.balance, currency)}</p>
        </div>
        <p className="col-span-3 text-muted">Due {formatDate(invoice.dueDate)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Amount (${currency})`}>
          <Input required type="number" min={0.01} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
      </div>
      {overpay > 0 && open.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-border bg-surface-2 p-3">
          <p className="text-xs font-medium text-fg">
            {formatMoney(overpay, currency)} over this invoice — put it towards:
          </p>
          {open.map((c) => {
            const on = picked.includes(c.id);
            const taken = capped.find((x) => x.charge === c.id)?.amount ?? 0;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  on ? "bg-primary-soft text-primary" : "text-fg-soft hover:bg-surface-3"
                }`}
              >
                <Package className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.title}</span>
                  <span className="block text-[11px] text-muted">
                    {formatMoney(c.balance, currency)} outstanding · {formatDate(c.date)}
                  </span>
                </span>
                {on && <span className="shrink-0 font-semibold">{formatMoney(taken, currency)}</span>}
              </button>
            );
          })}
          <p className="flex items-start gap-2 pt-0.5 text-[11px] text-muted">
            <WalletCards className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {takenByCharges > 0 && `${formatMoney(takenByCharges, currency)} to charges. `}
            {leftover > 0
              ? `${formatMoney(leftover, currency)} settles their other open invoices first, then stays as credit.`
              : "Nothing left over."}
          </p>
        </div>
      )}
      {overpay > 0 && open.length === 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-primary-soft px-3 py-2 text-xs text-primary">
          <WalletCards className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {formatMoney(overpay, currency)} over this invoice — it settles their other open invoices first, then stays as
          credit for the next one.
        </p>
      )}
      <Field label="Method">
        <SelectMenu
          value={method}
          onChange={setMethod}
          options={Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </Field>
      <Field label="Reference" hint="Optional">
        <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt / transaction ID" />
      </Field>
      <Field label="Note" hint="Optional">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          Record payment
        </Button>
      </div>
    </form>
  );
}
