"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import type { PlanDTO } from "@/types";

type FormState = {
  name: string;
  downloadMbps: string;
  uploadMbps: string;
  dataCapGB: string;
  unlimited: boolean;
  price: string;
  description: string;
};

const empty: FormState = { name: "", downloadMbps: "", uploadMbps: "", dataCapGB: "", unlimited: true, price: "", description: "" };

function fromPlan(p: PlanDTO | null | undefined): FormState {
  if (!p) return empty;
  return {
    name: p.name,
    downloadMbps: String(p.downloadMbps),
    uploadMbps: String(p.uploadMbps),
    dataCapGB: p.dataCapGB == null ? "" : String(p.dataCapGB),
    unlimited: p.dataCapGB == null,
    price: String(p.price),
    description: p.description,
  };
}

export function PlanForm({ open, onClose, plan, currency }: { open: boolean; onClose: () => void; plan?: PlanDTO | null; currency: string }) {
  return (
    <Modal open={open} onClose={onClose} title={plan ? "Edit plan" : "New plan"} description="Speeds, data allowance and monthly price.">
      {open && <PlanFormBody key={plan?.id ?? "new"} plan={plan} onClose={onClose} currency={currency} />}
    </Modal>
  );
}

function PlanFormBody({ plan, onClose, currency }: { plan?: PlanDTO | null; onClose: () => void; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState<FormState>(() => fromPlan(plan));
  const [loading, setLoading] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const body = {
      name: f.name,
      downloadMbps: Number(f.downloadMbps),
      uploadMbps: Number(f.uploadMbps),
      dataCapGB: f.unlimited || f.dataCapGB === "" ? null : Number(f.dataCapGB),
      price: Number(f.price),
      description: f.description,
    };
    try {
      if (plan) await api.patch(`/plans/${plan.id}`, body);
      else await api.post("/plans", body);
      toast.success(plan ? "Plan updated" : "Plan created");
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
      <Field label="Plan name">
        <Input required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Home 50" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Download (Mbps)">
          <Input required type="number" min={0} step="any" value={f.downloadMbps} onChange={(e) => set("downloadMbps", e.target.value)} />
        </Field>
        <Field label="Upload (Mbps)">
          <Input required type="number" min={0} step="any" value={f.uploadMbps} onChange={(e) => set("uploadMbps", e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Monthly price (${currency})`}>
          <Input required type="number" min={0} step="any" value={f.price} onChange={(e) => set("price", e.target.value)} />
        </Field>
        <Field label="Data cap (GB)">
          <Input
            type="number"
            min={0}
            step="any"
            disabled={f.unlimited}
            value={f.unlimited ? "" : f.dataCapGB}
            placeholder={f.unlimited ? "Unlimited" : ""}
            onChange={(e) => set("dataCapGB", e.target.value)}
          />
          <label className="mt-1.5 flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={f.unlimited} onChange={(e) => set("unlimited", e.target.checked)} className="accent-[var(--primary)]" />
            Unlimited data
          </label>
        </Field>
      </div>
      <Field label="Description" hint="Optional">
        <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Ideal for small families, streaming in HD…" />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {plan ? "Save changes" : "Create plan"}
        </Button>
      </div>
    </form>
  );
}
