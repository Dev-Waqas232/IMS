import { Badge } from "@/components/ui/badge";

const map = {
  active: { tone: "green", label: "Active" },
  suspended: { tone: "red", label: "Suspended" },
  inactive: { tone: "gray", label: "Inactive" },
} as const;

export function SubscriberStatusBadge({ status }: { status: keyof typeof map }) {
  const s = map[status];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}
