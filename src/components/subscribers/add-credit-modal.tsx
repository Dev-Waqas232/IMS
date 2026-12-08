"use client";
import { WalletCards } from "lucide-react";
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
import { formatMoney } from "@/lib/format";
import type { SubscriberDTO } from "@/types";

const METHODS = Object.entries(PAYMENT_METHOD_LABELS)
  .filter(([v]) => v !== "credit")
  .map(([value, label]) => ({ value, label }));

/** Takes money in advance: settles anything open, keeps the rest as credit. */
export function AddCreditModal({
  subscriber,
  currency,
  today,
  onClose,
}: {
  subscriber: SubscriberDTO | null;
  currency: string;
  today: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!subscriber}
      onClose={onClose}
      title="Add credit"
      description={subscriber ? `Advance payment from ${subscriber.name}` : ""}
      size="sm"
    >
      {subscriber && (
        <CreditForm key={subscriber.id} subscriber={subscriber} currency={currency} today={today} onClose={onClose} />
      )}
    </Modal>
  );
}

function CreditForm({
  subscriber,
  currency,
  today,
  onClose,
}: {
  subscriber: SubscriberDTO;
  currency: string;
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(today.slice(0, 10));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const monthly = subscriber.plan?.price ?? 0;
  const months = monthly > 0 && Number(amount) > 0 ? Number(amount) / monthly : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post(`/subscribers/${subscriber.id}/credit`, {
        amount: Number(amount),
        method,
        date,
        reference,
        note,
      });
      const base = data.invoicesSettled
        ? `Credit added · ${data.invoicesSettled} invoice${data.invoicesSettled === 1 ? "" : "s"} settled`
        : "Credit added";
      toast.success(data.reactivated ? `${base} · service reactivated` : base);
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
      <div className="flex items-start gap-2.5 rounded-xl bg-primary-soft px-3 py-2.5 text-xs text-primary">
        <WalletCards className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Money taken in advance. It settles any open invoice first, and whatever is left is held as credit and applied
          automatically when the next invoice is generated.
          {subscriber.credit > 0 && (
            <span className="mt-1 block font-medium">
              Current credit: {formatMoney(subscriber.credit, currency)}
            </span>
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Amount (${currency})`} hint={months >= 1 ? `≈ ${months.toFixed(1)} months` : undefined}>
          <Input
            required
            autoFocus
            type="number"
            min={0.01}
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
      </div>
      <Field label="Method">
        <SelectMenu value={method} onChange={setMethod} options={METHODS} />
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
        <Button type="submit" loading={loading} disabled={!Number(amount)}>
          Add credit
        </Button>
      </div>
    </form>
  );
}
