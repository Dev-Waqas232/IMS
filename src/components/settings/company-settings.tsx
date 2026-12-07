"use client";
import { Building2, ReceiptText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SelectMenu } from "@/components/ui/select-menu";
import { CategorySettings } from "@/components/settings/category-settings";
import { ImageUpload } from "@/components/ui/image-upload";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import type { CompanyDTO } from "@/types";

const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR", "INR", "BDT", "NPR", "LKR", "CAD", "AUD"];

export function CompanySettings({ company }: { company: CompanyDTO }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState(company);
  const [loading, setLoading] = useState(false);
  const set = <K extends keyof CompanyDTO>(k: K) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.patch("/settings/company", { ...f, dueDays: Number(f.dueDays), warningDays: Number(f.warningDays) });
      toast.success("Company settings saved");
      router.refresh();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  const currencies = CURRENCIES.includes(f.currency) ? CURRENCIES : [f.currency, ...CURRENCIES];

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader icon={<Building2 />} title="Company profile" description="Shown in the sidebar and on the sign-in page." />
        <div className="space-y-4 p-5">
          <Field label="Logo">
            <ImageUpload value={f.logo} onChange={(logo) => setF((s) => ({ ...s, logo }))} name={f.name} shape="square" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company name">
              <Input required value={f.name} onChange={set("name")} />
            </Field>
            <Field label="Email">
              <Input type="email" value={f.email} onChange={set("email")} />
            </Field>
            <Field label="Phone">
              <Input value={f.phone} onChange={set("phone")} />
            </Field>
            <Field label="Website">
              <Input value={f.website} onChange={set("website")} placeholder="https://" />
            </Field>
          </div>
          <Field label="Address">
            <Textarea value={f.address} onChange={set("address")} className="min-h-16" />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader icon={<ReceiptText />} title="Billing preferences" description="Changes apply to invoices generated from now on." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Currency">
            <SelectMenu
              value={f.currency}
              onChange={(v) => setF((s) => ({ ...s, currency: v }))}
              options={currencies.map((c) => ({ value: c, label: c }))}
            />
          </Field>
          <Field label="Invoice prefix">
            <Input required maxLength={10} value={f.invoicePrefix} onChange={set("invoicePrefix")} />
          </Field>
          <Field label="Payment due after (days)" hint="From the invoice date">
            <Input required type="number" min={0} max={60} value={f.dueDays} onChange={set("dueDays")} />
          </Field>
          <Field label="'Due soon' warning (days)" hint="Amber badge window">
            <Input required type="number" min={0} max={30} value={f.warningDays} onChange={set("warningDays")} />
          </Field>
        </div>
      </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={loading}>
            Save changes
          </Button>
        </div>
      </form>

      <CategorySettings categories={company.expenseCategories} />
    </div>
  );
}
