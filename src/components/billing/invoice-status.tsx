import { AlertCircle, CheckCircle2, Clock, Ban, Hourglass } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getInvoiceDisplayStatus } from "@/lib/billing";
import type { InvoiceDTO } from "@/types";

const icons = {
  paid: CheckCircle2,
  pending: Hourglass,
  due_soon: Clock,
  overdue: AlertCircle,
  void: Ban,
};

export function InvoiceStatusBadge({
  invoice,
  today,
  warningDays,
  showDetail = true,
}: {
  invoice: Pick<InvoiceDTO, "status" | "dueDate" | "amount" | "amountPaid">;
  today: string;
  warningDays: number;
  showDetail?: boolean;
}) {
  const info = getInvoiceDisplayStatus(invoice, new Date(today), warningDays);
  const Icon = icons[info.status];
  return (
    <div className="flex flex-col items-start gap-0.5">
      <Badge tone={info.tone} pulse={info.status === "overdue"} title={info.detail}>
        <Icon className="h-3 w-3" />
        {info.status === "overdue" ? "Overdue · Pending" : info.label}
      </Badge>
      {showDetail && info.status !== "paid" && info.status !== "void" && (
        <span
          className={
            info.tone === "red"
              ? "text-[11px] text-rose-600 dark:text-rose-400"
              : info.tone === "amber"
                ? "text-[11px] text-amber-600 dark:text-amber-400"
                : "text-[11px] text-muted"
          }
        >
          {info.status === "overdue" ? info.detail.replace(/^Pending( · Partial)? · /, "") : info.detail}
        </span>
      )}
    </div>
  );
}
