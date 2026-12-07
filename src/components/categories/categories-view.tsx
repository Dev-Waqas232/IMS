"use client";
import { motion } from "framer-motion";
import { ArrowDownWideNarrow, ArrowRight, CalendarClock, Hash, Pencil, Plus, Tag, Tags, Trash2, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { FilterBar, FilterSelect, SearchBox, Tabs, useQueryUpdater } from "@/components/ui/url-controls";
import { api, apiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import type { CategoryDTO } from "@/types";

export function CategoriesView({ categories, currency }: { categories: CategoryDTO[]; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const { params } = useQueryUpdater();
  const usage = params.get("usage") ?? "";
  const sort = params.get("sort") ?? "";
  const q = (params.get("q") ?? "").trim().toLowerCase();

  const visible = useMemo(() => {
    const list = categories.filter((c) => {
      if (usage === "used" && c.expenseCount === 0) return false;
      if (usage === "unused" && c.expenseCount > 0) return false;
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === "spent") list.sort((a, b) => b.total - a.total);
    else if (sort === "count") list.sort((a, b) => b.expenseCount - a.expenseCount);
    return list;
  }, [categories, usage, sort, q]);
  const isFiltered = !!(usage || q);

  const totalSpent = categories.reduce((a, c) => a + c.total, 0);
  const inUse = categories.filter((c) => c.expenseCount > 0).length;
  const top = [...categories].sort((a, b) => b.total - a.total)[0];
  const max = Math.max(1, ...categories.map((c) => c.total));

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete("/categories", { data: { name: deleting.name } });
      toast.success(`"${deleting.name}" deleted`);
      setDeleting(null);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        icon={<Tags />}
        title="Expense categories"
        description="Your own buckets for every cost. They drive the expenses filter, the form and the breakdown."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New category
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label="Categories" value={categories.length} sub={`${inUse} in use`} icon={<Tags />} accent="primary" />
        <StatCard index={1} label="Total spent" value={formatMoney(totalSpent, currency)} sub="All time" icon={<Wallet />} accent="copper" />
        <StatCard
          index={2}
          label="Biggest bucket"
          value={top && top.total > 0 ? top.name : "—"}
          sub={top && top.total > 0 ? formatMoney(top.total, currency) : "No expenses yet"}
          icon={<Tag />}
          accent="amber"
        />
        <StatCard
          index={3}
          label="Unused"
          value={categories.length - inUse}
          sub="Safe to delete"
          icon={<Hash />}
          accent="gray"
        />
      </div>

      {categories.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <Tabs
            param="usage"
            defaultValue=""
            tabs={[
              { value: "", label: "All", count: categories.length },
              { value: "used", label: "In use", count: inUse },
              { value: "unused", label: "Unused", count: categories.length - inUse },
            ]}
          />
          <FilterBar className="xl:w-auto">
            <FilterSelect
              param="sort"
              allLabel="Name (A–Z)"
              icon={<ArrowDownWideNarrow />}
              options={[
                { value: "spent", label: "Most spent" },
                { value: "count", label: "Most expenses" },
              ]}
            />
            <SearchBox placeholder="Category name…" className="sm:w-64" />
          </FilterBar>
        </div>
      )}

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Tags />}
            title={isFiltered ? "No categories match" : "No categories yet"}
            description={
              isFiltered
                ? "Try another search or switch tabs."
                : "Create your first category to start grouping expenses."
            }
            action={
              isFiltered ? undefined : (
                <Button onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> New category
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((c, i) => (
            <motion.div
              key={c.name}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <Card hover className="sheen group flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary ring-1 ring-inset ring-primary/15 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110">
                      <Tag className="h-4 w-4" />
                    </span>
                    <h3 className="truncate text-base font-semibold text-fg">{c.name}</h3>
                  </div>
                  <Badge tone={c.expenseCount > 0 ? "primary" : "gray"} dot>
                    {c.expenseCount > 0 ? "In use" : "Unused"}
                  </Badge>
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="bg-gradient-to-br from-fg to-primary bg-clip-text text-2xl font-semibold tracking-tight tabular-nums text-transparent">
                    {formatMoney(c.total, currency)}
                  </span>
                  <span className="text-xs text-muted">total</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60"
                    initial={{ width: 0 }}
                    animate={{ width: `${(c.total / max) * 100}%` }}
                    transition={{ duration: 0.55, delay: i * 0.03, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-surface-2 p-2.5 transition-colors duration-200 group-hover:bg-primary-soft/60">
                    <Hash className="mb-1 h-3.5 w-3.5 text-primary" />
                    <p className="font-semibold text-fg">{c.expenseCount}</p>
                    <p className="text-muted">Expense{c.expenseCount === 1 ? "" : "s"}</p>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-2.5 transition-colors duration-200 group-hover:bg-primary-soft/60">
                    <CalendarClock className="mb-1 h-3.5 w-3.5 text-primary" />
                    <p className="font-semibold text-fg">{c.lastUsed ? formatDate(c.lastUsed) : "—"}</p>
                    <p className="text-muted">Last used</p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-4">
                  <Link
                    href={`/expenses?category=${encodeURIComponent(c.name)}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-primary"
                  >
                    View expenses <ArrowRight className="h-3 w-3" />
                  </Link>
                  <div className="flex gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Rename" onClick={() => setEditing(c)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-rose-600"
                      title={c.expenseCount > 0 ? "Move its expenses before deleting" : "Delete"}
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <CategoryForm open={creating} onClose={() => setCreating(false)} />
      <CategoryForm open={!!editing} category={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title="Delete category?"
        confirmLabel="Delete"
        message={
          <>
            <span className="font-medium text-fg">{deleting?.name}</span> will be removed from the list.{" "}
            {deleting && deleting.expenseCount > 0
              ? `${deleting.expenseCount} expense${deleting.expenseCount === 1 ? "" : "s"} still use it, so rename it instead or move those expenses first.`
              : "Nothing uses it, so nothing else changes."}
          </>
        }
      />
    </>
  );
}

function CategoryForm({ open, onClose, category }: { open: boolean; onClose: () => void; category?: CategoryDTO | null }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? "Rename category" : "New category"}
      description={
        category && category.expenseCount > 0
          ? `${category.expenseCount} expense${category.expenseCount === 1 ? "" : "s"} will move to the new name.`
          : undefined
      }
    >
      {open && <CategoryFormBody key={category?.name ?? "new"} category={category} onClose={onClose} />}
    </Modal>
  );
}

function CategoryFormBody({ category, onClose }: { category?: CategoryDTO | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(category?.name ?? "");
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = name.trim();
    if (!value) return;
    setLoading(true);
    try {
      if (category) {
        const { data } = await api.patch("/categories", { from: category.name, to: value });
        toast.success(data.moved ? `Renamed · ${data.moved} expense${data.moved === 1 ? "" : "s"} moved` : "Category renamed");
      } else {
        await api.post("/categories", { name: value });
        toast.success(`"${value}" added`);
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
      <Field label="Category name" hint="Up to 40 characters">
        <Input autoFocus required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fuel" icon={<Tag />} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading} disabled={!name.trim()}>
          {category ? "Save name" : "Add category"}
        </Button>
      </div>
    </form>
  );
}
