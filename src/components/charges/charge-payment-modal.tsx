"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-picker";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SelectMenu } from "@/components/ui/select-menu";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { ChargeDTO } from "@/types";

/** Money paid against one charge on its own — no invoice involved. */
export function ChargePaymentModal({
  charge,
  currency,
  today,
  onClose,
}: {
  charge: ChargeDTO | null;
  currency: string;
  today: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!charge}
      onClose={onClose}
      title="Record payment"
      description={charge ? `${charge.title} · ${charge.subscriber?.name ?? ""}` : ""}
      size="sm"
    >
      {charge && <ChargePaymentForm key={charge.id} charge={charge} currency={currency} today={today} onClose={onClose} />}
    </Modal>
  );
}

function ChargePaymentForm({
  charge,
  currency,
  today,
  onClose,
}: {
  charge: ChargeDTO;
  currency: string;
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState(String(charge.balance));
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(today.slice(0, 10));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const over = Math.max(0, Number(amount || 0) - charge.balance);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post(`/charges/${charge.id}/payments`, {
        amount: Number(amount),
        method,
        date,
        reference,
        note,
      });
      toast.success(data.status === "paid" ? "Charge settled" : "Payment recorded");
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
          <p className="text-muted">Charge</p>
          <p className="font-semibold text-fg">{formatMoney(charge.amount, currency)}</p>
        </div>
        <div>
          <p className="text-muted">Paid</p>
          <p className="font-semibold text-fg">{formatMoney(charge.amountPaid, currency)}</p>
        </div>
        <div>
          <p className="text-muted">Balance</p>
          <p className="font-semibold text-primary">{formatMoney(charge.balance, currency)}</p>
        </div>
        <p className="col-span-3 text-muted">Raised {formatDate(charge.date)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Amount (${currency})`}>
          <Input required type="number" min={0.01} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
      </div>
      {over > 0 && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          Only {formatMoney(charge.balance, currency)} can go on this charge — the extra will not be recorded. Use the
          invoice payment screen to spread money across their other charges and credit.
        </p>
      )}
      <Field label="Method">
        <SelectMenu
          value={method}
          onChange={setMethod}
          options={Object.entries(PAYMENT_METHOD_LABELS)
            .filter(([v]) => v !== "credit")
            .map(([value, label]) => ({ value, label }))}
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
