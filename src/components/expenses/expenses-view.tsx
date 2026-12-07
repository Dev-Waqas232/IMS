"use client";
import { motion } from "framer-motion";
import { Check, FolderPlus, Loader2, Pencil, Plus, Receipt, Tag, Trash2, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateField } from "@/components/ui/date-picker";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { EmptyState, PageHeader, Table, Td, Th, rowClass } from "@/components/ui/misc";
import { SelectMenu } from "@/components/ui/select-menu";
import { useToast } from "@/components/ui/toast";
import { FilterBar, FilterSelect, MonthFilter, Pagination, SearchBox } from "@/components/ui/url-controls";
import { api, apiError } from "@/lib/api";
import { PAYMENT_METHOD_LABELS } from "@/lib/billing";
import { formatDate, formatMoney } from "@/lib/format";
import type { ExpenseDTO, Paginated } from "@/types";

type Data = Paginated<ExpenseDTO> & { totalAmount: number; byCategory: { category: string; amount: number }[] };

export function ExpensesView({
  data,
  categories,
  currency,
  today,
  filtered,
}: {
  data: Data;
  categories: string[];
  currency: string;
  today: string;
  filtered: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ExpenseDTO | null>(null);
  const [deleting, setDeleting] = useState<ExpenseDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/expenses/${deleting.id}`);
      toast.success("Expense deleted");
      setDeleting(null);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const max = Math.max(1, ...data.byCategory.map((c) => c.amount));

  return (
    <>
      <PageHeader
        icon={<Receipt />}
        title="Expenses"
        description="Bandwidth, equipment, salaries and other running costs."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Add expense
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <FilterBar>
            <MonthFilter />
            <FilterSelect
              param="category"
              allLabel="All categories"
              icon={<Tag />}
              options={categories.map((c) => ({ value: c, label: c }))}
            />
            <SearchBox placeholder="Title, vendor…" />
          </FilterBar>

          <Card className="min-w-0 overflow-hidden">
            {data.items.length === 0 ? (
              <EmptyState
                icon={<Receipt />}
                title={filtered ? "No expenses match" : "No expenses yet"}
                description={filtered ? "Try another month or category." : "Record your first expense to track profit accurately."}
              />
            ) : (
              <>
                <Table minWidth={600}>
                  <thead>
                    <tr>
                      <Th icon={<Receipt />}>Expense</Th>
                      <Th icon={<Tag />}>Category</Th>
                      <Th>Date</Th>
                      <Th align="right" icon={<Wallet />}>
                        Amount
                      </Th>
                      <Th className="w-20" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((e, i) => (
                      <motion.tr
                        key={e.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className={rowClass}
                      >
                        <Td>
                          <p className="font-medium">{e.title}</p>
                          <p className="text-xs text-muted">
                            {[e.vendor, PAYMENT_METHOD_LABELS[e.paymentMethod] ?? e.paymentMethod].filter(Boolean).join(" · ")}
                          </p>
                        </Td>
                        <Td>
                          <Badge tone="primary">{e.category}</Badge>
                        </Td>
                        <Td className="whitespace-nowrap text-xs text-muted">{formatDate(e.date)}</Td>
                        <Td className="text-right font-medium tabular-nums">{formatMoney(e.amount, currency)}</Td>
                        <Td className="text-right">
                          <div className="flex justify-end gap-1 opacity-60 transition-opacity group-hover/row:opacity-100">
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit" onClick={() => setEditing(e)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-rose-600" title="Delete" onClick={() => setDeleting(e)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </Td>
                      </motion.tr>
                    ))}
                  </tbody>
                </Table>
                <Pagination page={data.page} pages={data.pages} total={data.total} label="expenses" />
              </>
            )}
          </Card>
        </div>

        <Card hover className="h-fit">
          <CardHeader icon={<Wallet />} title="Breakdown" description={filtered ? "For current filters" : "All time"} />
          <div className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted">Total</p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums text-fg">{formatMoney(data.totalAmount, currency)}</p>
            <div className="mt-5 space-y-3">
              {data.byCategory.length === 0 && <p className="text-sm text-muted">No data</p>}
              {data.byCategory.map((c, i) => (
                <div key={c.category} className="group/bar">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-fg transition-colors group-hover/bar:text-primary">{c.category}</span>
                    <span className="tabular-nums text-muted">{formatMoney(c.amount, currency)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60 transition-opacity group-hover/bar:opacity-80"
                      initial={{ width: 0 }}
                      animate={{ width: `${(c.amount / max) * 100}%` }}
                      transition={{ duration: 0.55, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <ExpenseForm open={creating} onClose={() => setCreating(false)} categories={categories} currency={currency} today={today} />
      <ExpenseForm open={!!editing} expense={editing} onClose={() => setEditing(null)} categories={categories} currency={currency} today={today} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Delete expense?"
        confirmLabel="Delete"
        message={
          <>
            <span className="font-medium text-fg">{deleting?.title}</span> ({formatMoney(deleting?.amount ?? 0, currency)}) will
            be permanently deleted.
          </>
        }
      />
    </>
  );
}

function ExpenseForm({
  open,
  onClose,
  expense,
  categories,
  currency,
  today,
}: {
  open: boolean;
  onClose: () => void;
  expense?: ExpenseDTO | null;
  categories: string[];
  currency: string;
  today: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={expense ? "Edit expense" : "Add expense"}>
      {open && (
        <ExpenseFormBody
          key={expense?.id ?? "new"}
          expense={expense}
          categories={categories}
          onClose={onClose}
          currency={currency}
          today={today}
        />
      )}
    </Modal>
  );
}

/** Inline "add category" row shown inside the category dropdown. */
function AddCategory({ onAdded }: { onAdded: (name: string) => void }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const value = name.trim();
    if (!value) return;
    setSaving(true);
    try {
      await api.post("/categories", { name: value });
      toast.success(`Category "${value}" added`);
      setName("");
      onAdded(value);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5 px-1 py-1">
      <div className="relative flex-1">
        <FolderPlus className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            }
          }}
          placeholder="New category"
          className="h-8 w-full rounded-lg border border-border bg-surface pl-8 pr-2 text-xs text-fg placeholder:text-muted/70 focus:border-primary focus:outline-none"
        />
      </div>
      <button
        type="button"
        onClick={add}
        disabled={saving || !name.trim()}
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-fg transition hover:bg-primary-hover disabled:opacity-40"
        aria-label="Add category"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function ExpenseFormBody({
  expense,
  categories,
  onClose,
  currency,
  today,
}: {
  expense?: ExpenseDTO | null;
  categories: string[];
  onClose: () => void;
  currency: string;
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [extra, setExtra] = useState<string[]>([]);
  const [f, setF] = useState({
    title: expense?.title ?? "",
    category: expense?.category ?? categories[0] ?? "Other",
    amount: expense ? String(expense.amount) : "",
    date: (expense?.date ?? today).slice(0, 10),
    vendor: expense?.vendor ?? "",
    paymentMethod: expense?.paymentMethod ?? "cash",
    note: expense?.note ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setValue = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const allCategories = Array.from(new Set([...categories, ...extra, f.category].filter(Boolean)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const body = { ...f, amount: Number(f.amount) };
      if (expense) await api.patch(`/expenses/${expense.id}`, body);
      else await api.post("/expenses", body);
      toast.success(expense ? "Expense updated" : "Expense added");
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
      <Field label="Title">
        <Input required autoFocus value={f.title} onChange={set("title")} placeholder="e.g. Upstream bandwidth — March" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category" hint="Owner-managed">
          <SelectMenu
            icon={<Tag />}
            value={f.category}
            onChange={setValue("category")}
            options={allCategories.map((c) => ({ value: c, label: c }))}
            footer={
              <AddCategory
                onAdded={(name) => {
                  setExtra((x) => [...x, name]);
                  setF((s) => ({ ...s, category: name }));
                }}
              />
            }
          />
        </Field>
        <Field label={`Amount (${currency})`}>
          <Input required type="number" min={0.01} step="any" value={f.amount} onChange={set("amount")} />
        </Field>
        <Field label="Date">
          <DateField value={f.date} onChange={setValue("date")} />
        </Field>
        <Field label="Paid via">
          <SelectMenu
            value={f.paymentMethod}
            onChange={setValue("paymentMethod")}
            options={Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </Field>
      </div>
      <Field label="Vendor" hint="Optional">
        <Input value={f.vendor} onChange={set("vendor")} />
      </Field>
      <Field label="Note" hint="Optional">
        <Textarea value={f.note} onChange={set("note")} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {expense ? "Save changes" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}
