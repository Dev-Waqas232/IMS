"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-picker";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SelectMenu } from "@/components/ui/select-menu";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { formatMoney } from "@/lib/format";
import type { ChargeDTO, SubscriberDTO } from "@/types";

export function ChargeForm({
  open,
  charge,
  subscribers,
  categories,
  currency,
  today,
  defaultSubscriber,
  onClose,
}: {
  open: boolean;
  charge?: ChargeDTO | null;
  subscribers: SubscriberDTO[];
  categories: string[];
  currency: string;
  today: string;
  defaultSubscriber?: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={charge ? "Edit charge" : "Add charge"}
      description={
        charge
          ? "What the customer owes for this job."
          : "Something a customer owes for outside their subscription — a router, cable, an installation."
      }
      size="sm"
    >
      <ChargeFields
        key={charge?.id ?? "new"}
        charge={charge ?? null}
        subscribers={subscribers}
        categories={categories}
        currency={currency}
        today={today}
        defaultSubscriber={defaultSubscriber}
        onClose={onClose}
      />
    </Modal>
  );
}

function ChargeFields({
  charge,
  subscribers,
  categories,
  currency,
  today,
  defaultSubscriber,
  onClose,
}: {
  charge: ChargeDTO | null;
  subscribers: SubscriberDTO[];
  categories: string[];
  currency: string;
  today: string;
  defaultSubscriber?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [subscriber, setSubscriber] = useState(charge?.subscriber?.id ?? defaultSubscriber ?? subscribers[0]?.id ?? "");
  const [title, setTitle] = useState(charge?.title ?? "");
  const [amount, setAmount] = useState(charge ? String(charge.amount) : "");
  const [date, setDate] = useState((charge?.date ?? today).slice(0, 10));
  const [note, setNote] = useState(charge?.note ?? "");
  const [costAmount, setCostAmount] = useState("");
  const [costCategory, setCostCategory] = useState(categories.includes("Equipment") ? "Equipment" : categories[0] ?? "");
  const [paidNow, setPaidNow] = useState(false);
  const [paidMethod, setPaidMethod] = useState("cash");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (charge) {
        await api.patch(`/charges/${charge.id}`, { title, amount: Number(amount), date, note });
        toast.success("Charge updated");
      } else {
        const { data } = await api.post("/charges", {
          subscriber,
          title,
          amount: Number(amount),
          date,
          note,
          costAmount: Number(costAmount || 0),
          costCategory,
          paidNow,
          paidMethod,
        });
        toast.success(
          paidNow
            ? `Charge recorded and settled${data.expenseCreated ? " · cost logged as an expense" : ""}`
            : `Charge added to their outstanding${data.expenseCreated ? " · cost logged as an expense" : ""}`,
        );
      }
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
      {!charge && (
        <Field label="Customer">
          <SelectMenu
            value={subscriber}
            onChange={setSubscriber}
            options={subscribers.map((s) => ({ value: s.id, label: s.name, hint: s.phone }))}
          />
        </Field>
      )}
      <Field label="What is it for">
        <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="TP-Link router + 30m cable" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Amount (${currency})`} hint="What they owe">
          <Input required type="number" min={0.01} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={setDate} />
        </Field>
      </div>

      {!charge && (
        <>
          <div className="space-y-3 rounded-xl border border-border bg-surface-2 p-3">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={paidNow}
                onChange={(e) => setPaidNow(e.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--primary)]"
              />
              <span className="text-xs">
                <span className="block font-medium text-fg">Paid on the spot</span>
                <span className="block text-muted">
                  {paidNow
                    ? `Settled in full now — ${formatMoney(Number(amount || 0), currency)}.`
                    : "Leave off to add it to their outstanding, paid alongside the monthly bill."}
                </span>
              </span>
            </label>
            {paidNow && (
              <Field label="Method">
                <SelectMenu
                  value={paidMethod}
                  onChange={setPaidMethod}
                  options={Object.entries(PAYMENT_METHOD_LABELS)
                    .filter(([v]) => v !== "credit")
                    .map(([value, label]) => ({ value, label }))}
                />
              </Field>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={`Cost to us (${currency})`} hint="Optional">
              <Input type="number" min={0} step="any" value={costAmount} onChange={(e) => setCostAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Expense category">
              <SelectMenu
                value={costCategory}
                onChange={setCostCategory}
                options={categories.map((c) => ({ value: c, label: c }))}
              />
            </Field>
          </div>
          {Number(costAmount) > 0 && (
            <p className="text-xs text-muted">
              Recorded as a company expense too, so the margin on this job is{" "}
              <span className="font-medium text-fg">
                {formatMoney(Math.max(0, Number(amount || 0) - Number(costAmount || 0)), currency)}
              </span>
              .
            </p>
          )}
        </>
      )}

      <Field label="Note" hint="Optional">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {charge ? "Save" : "Add charge"}
        </Button>
      </div>
    </form>
  );
}
