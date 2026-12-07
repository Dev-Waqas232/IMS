"use client";
import { ArrowRight, Tags } from "lucide-react";
import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";

/** Pointer to the full Categories page (the single place categories are managed). */
export function CategorySettings({ categories }: { categories: string[] }) {
  return (
    <Card hover>
      <CardHeader
        icon={<Tags />}
        title="Expense categories"
        description="Your own buckets for every cost — used by the expenses filter, form and breakdown."
        action={
          <Link
            href="/categories"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:underline"
          >
            Manage <ArrowRight className="h-3 w-3" />
          </Link>
        }
      />
      <div className="flex flex-wrap gap-2 p-5">
        {categories.map((c) => (
          <span
            key={c}
            className="rounded-full border border-border bg-surface-2/60 px-3 py-1 text-xs font-medium text-fg-soft"
          >
            {c}
          </span>
        ))}
      </div>
    </Card>
  );
}
