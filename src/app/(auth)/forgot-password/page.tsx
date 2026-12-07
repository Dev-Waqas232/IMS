import { ArrowLeft, KeyRound, Terminal, UserCog } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <KeyRound className="h-5 w-5" />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-fg">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">Password resets are handled inside your team. No email is sent.</p>

      <ul className="mt-6 space-y-4 text-sm">
        <li className="flex gap-3">
          <UserCog className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span className="text-muted">
            Ask another admin to open <span className="font-medium text-fg">Settings → Team</span> and generate a
            reset link for your account. Open the link to choose a new password.
          </span>
        </li>
        <li className="flex gap-3">
          <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span className="text-muted">
            If you are the only admin, run this on the server:
            <code className="mt-1.5 block rounded-lg bg-surface-2 px-2.5 py-1.5 font-mono text-xs text-fg">
              pnpm reset-password you@company.com NewPass123
            </code>
          </span>
        </li>
      </ul>

      <Link href="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>
    </div>
  );
}
