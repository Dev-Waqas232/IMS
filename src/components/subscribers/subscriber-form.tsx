"use client";
import { Info, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { DateField } from "@/components/ui/date-picker";
import { SelectMenu } from "@/components/ui/select-menu";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import type { PlanDTO, SubscriberDTO } from "@/types";

type Props = {
  open: boolean;
  onClose: () => void;
  subscriber?: SubscriberDTO | null;
  plans: PlanDTO[];
  today: string;
};

export function SubscriberForm({ open, onClose, subscriber, plans, today }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={subscriber ? "Edit subscriber" : "Add subscriber"}
      description={subscriber ? "Plan changes apply from the next billing cycle." : "The first invoice is created for the cycle starting on the start date."}
    >
      {open && <Body key={subscriber?.id ?? "new"} subscriber={subscriber} plans={plans} today={today} onClose={onClose} />}
    </Modal>
  );
}

function Body({ subscriber, plans, today, onClose }: Omit<Props, "open">) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [f, setF] = useState({
    name: subscriber?.name ?? "",
    phone: subscriber?.phone ?? "",
    email: subscriber?.email ?? "",
    cnic: subscriber?.cnic ?? "",
    connectionId: subscriber?.connectionId ?? "",
    area: subscriber?.area ?? "",
    address: subscriber?.address ?? "",
    plan: subscriber?.plan?.id ?? plans[0]?.id ?? "",
    startDate: today.slice(0, 10),
    notes: subscriber?.notes ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (subscriber) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { startDate, ...rest } = f;
        await api.patch(`/subscribers/${subscriber.id}`, rest);
        toast.success("Subscriber updated");
      } else {
        const { data } = await api.post("/subscribers", f);
        toast.success(data.invoicesCreated ? "Subscriber added · first invoice created" : "Subscriber added");
      }
      onClose();
      router.refresh();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  const day = Number(f.startDate.slice(8, 10));

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name">
          <Input required autoFocus value={f.name} onChange={set("name")} />
        </Field>
        <Field label="Phone">
          <Input required value={f.phone} onChange={set("phone")} placeholder="03xx-xxxxxxx" />
        </Field>
        <Field label="Email" hint="Optional">
          <Input type="email" value={f.email} onChange={set("email")} />
        </Field>
        <Field label="CNIC / ID" hint="Optional">
          <Input value={f.cnic} onChange={set("cnic")} />
        </Field>
        <Field label="Connection ID" hint="Optional">
          <Input value={f.connectionId} onChange={set("connectionId")} placeholder="PPPoE username, ONT ID…" />
        </Field>
        <Field label="Area" hint="Optional">
          <Input value={f.area} onChange={set("area")} />
        </Field>
      </div>
      <Field label="Address" hint="Optional">
        <Input value={f.address} onChange={set("address")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Plan">
          <SelectMenu
            icon={<Package />}
            value={f.plan}
            onChange={(v) => setF((s) => ({ ...s, plan: v }))}
            placeholder="Choose a plan"
            options={plans.map((p) => ({
              value: p.id,
              label: `${p.name}${p.isActive ? "" : " (inactive)"}`,
              hint: String(p.price),
            }))}
          />
        </Field>
        {!subscriber && (
          <Field label="Start date">
            <DateField value={f.startDate} onChange={(v) => setF((s) => ({ ...s, startDate: v }))} />
          </Field>
        )}
      </div>
      {!subscriber && day > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-primary-soft px-3 py-2 text-xs text-primary">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Bills on day {day} of every month{day > 28 ? " (or the last day of shorter months)" : ""}. Each cycle runs from the
          {" "}{day}{ordinal(day)} to the {day}{ordinal(day)} of the next month.
        </p>
      )}
      <Field label="Notes" hint="Optional">
        <Textarea value={f.notes} onChange={set("notes")} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {subscriber ? "Save changes" : "Add subscriber"}
        </Button>
      </div>
    </form>
  );
}

function ordinal(n: number) {
  if (n >= 11 && n <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}
