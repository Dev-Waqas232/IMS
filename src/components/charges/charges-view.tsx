"use client";
import { motion } from "framer-motion";
import {
  Banknote,
  CircleDollarSign,
  HandCoins,
  Package,
  Pencil,
  Plus,
  Trash2,
  User,
  Wallet,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChargeForm } from "@/components/charges/charge-form";
import { ChargePaymentModal } from "@/components/charges/charge-payment-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Avatar, EmptyState, PageHeader, Table, Td, Th, rowClass } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat-card";
import { useToast } from "@/components/ui/toast";
import { FilterBar, Pagination, SearchBox, Tabs } from "@/components/ui/url-controls";
import { api, apiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import type { ChargeDTO, Paginated, SubscriberDTO } from "@/types";

type Data = Paginated<ChargeDTO> & {
  totals: { billed: number; collected: number; outstanding: number };
};
type Counts = { all: number; outstanding: number; paid: number; void: number };

const TONE: Record<ChargeDTO["status"], { tone: "green" | "ink" | "amber" | "gray"; label: string }> = {
  paid: { tone: "green", label: "Paid" },
  partial: { tone: "amber", label: "Part paid" },
  unpaid: { tone: "ink", label: "Outstanding" },
  void: { tone: "gray", label: "Void" },
};

export function ChargesView({
  data,
  counts,
  subscribers,
  categories,
  currency,
  today,
}: {
  data: Data;
  counts: Counts;
  subscribers: SubscriberDTO[];
  categories: string[];
  currency: string;
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ChargeDTO | null>(null);
  const [paying, setPaying] = useState<ChargeDTO | null>(null);
  const [deleting, setDeleting] = useState<ChargeDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const { data: res } = await api.delete(`/charges/${deleting.id}`);
      toast.success(res.voided ? "Charge voided" : "Charge deleted");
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
        icon={<Wrench />}
        title="Charges"
        description="One-off things customers owe for — routers, cable, installation work. Separate from company expenses."
        actions={
          <Button onClick={() => setCreating(true)} disabled={subscribers.length === 0}>
            <Plus className="h-4 w-4" /> Add charge
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard index={0} label="Billed" value={formatMoney(data.totals.billed, currency)} icon={<CircleDollarSign />} accent="primary" />
        <StatCard index={1} label="Collected" value={formatMoney(data.totals.collected, currency)} icon={<HandCoins />} accent="green" />
        <StatCard index={2} label="Outstanding" value={formatMoney(data.totals.outstanding, currency)} icon={<Wallet />} accent={data.totals.outstanding > 0 ? "red" : "gray"} />
      </div>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          param="status"
          defaultValue=""
          tabs={[
            { value: "", label: "All", count: counts.all },
            { value: "outstanding", label: "Outstanding", count: counts.outstanding },
            { value: "paid", label: "Paid", count: counts.paid },
            { value: "void", label: "Void", count: counts.void },
          ]}
        />
        <FilterBar className="xl:w-auto">
          <SearchBox placeholder="Customer, item…" className="sm:w-72" />
        </FilterBar>
      </div>

      <Card className="overflow-hidden">
        {data.items.length === 0 ? (
          <EmptyState
            icon={<Wrench />}
            title={counts.all === 0 ? "No charges yet" : "No matches"}
            description={
              counts.all === 0
                ? "Bill a customer for a router, cable or an installation job. They can pay on the spot or alongside their monthly bill."
                : "Try a different search or filter."
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th icon={<User />}>Customer</Th>
                  <Th icon={<Package />}>For</Th>
                  <Th>Status</Th>
                  <Th align="right">Amount</Th>
                  <Th align="right" icon={<Wallet />}>
                    Outstanding
                  </Th>
                  <Th className="w-28" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((c, i) => (
                  <motion.tr
                    key={c.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className={rowClass}
                  >
                    <Td>
                      {c.subscriber ? (
                        <Link href={`/subscribers/${c.subscriber.id}`} className="group/link flex items-center gap-3">
                          <Avatar name={c.subscriber.name} size={30} />
                          <div className="min-w-0">
                            <p className="truncate font-medium transition-colors group-hover/link:text-primary">
                              {c.subscriber.name}
                            </p>
                            <p className="truncate text-xs text-muted">{c.subscriber.phone}</p>
                          </div>
                        </Link>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </Td>
                    <Td>
                      <p className="font-medium">{c.title}</p>
                      <p className="text-xs text-muted">
                        {formatDate(c.date)}
                        {c.costAmount > 0 && ` · cost ${formatMoney(c.costAmount, currency)}`}
                      </p>
                    </Td>
                    <Td>
                      <Badge tone={TONE[c.status].tone}>{TONE[c.status].label}</Badge>
                    </Td>
                    <Td className="text-right tabular-nums">{formatMoney(c.amount, currency)}</Td>
                    <Td className="text-right tabular-nums">
                      {c.balance > 0 ? (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          {formatMoney(c.balance, currency)}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Clear</span>
                      )}
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        {c.balance > 0 && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPaying(c)} title="Record payment">
                            <Banknote className="h-4 w-4 text-primary" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(c)} title="Edit">
                          <Pencil className="h-4 w-4 text-muted" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDeleting(c)} title="Delete">
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </Td>
                  </motion.tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={data.page} pages={data.pages} total={data.total} label="charges" />
          </>
        )}
      </Card>

      <ChargeForm
        open={creating}
        subscribers={subscribers}
        categories={categories}
        currency={currency}
        today={today}
        onClose={() => setCreating(false)}
      />
      <ChargeForm
        open={!!editing}
        charge={editing}
        subscribers={subscribers}
        categories={categories}
        currency={currency}
        today={today}
        onClose={() => setEditing(null)}
      />
      <ChargePaymentModal charge={paying} currency={currency} today={today} onClose={() => setPaying(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        title={deleting && deleting.amountPaid > 0 ? "Void this charge?" : "Delete this charge?"}
        confirmLabel={deleting && deleting.amountPaid > 0 ? "Void" : "Delete"}
        message={
          deleting && deleting.amountPaid > 0 ? (
            <>
              <span className="font-medium text-fg">{deleting?.title}</span> already has payments against it, so it will
              be marked void and kept in the books rather than deleted.
            </>
          ) : (
            <>
              <span className="font-medium text-fg">{deleting?.title}</span> will be permanently deleted.
            </>
          )
        }
      />
    </>
  );
}
