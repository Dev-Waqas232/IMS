import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center shadow-card sm:p-8">
        <h1 className="text-lg font-semibold text-fg">Missing reset token</h1>
        <p className="mt-1 text-sm text-muted">Open the full link an admin shared with you.</p>
        <Link href="/login" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return <ResetForm token={token} />;
}
