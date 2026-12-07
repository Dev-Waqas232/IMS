"use client";
import { motion } from "framer-motion";
import { CheckCircle2, Lock } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { api, apiError } from "@/lib/api";

export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters");
    if (password !== confirm) return setError("Passwords do not match");
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8"
    >
      {done ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h1 className="mt-3 text-lg font-semibold text-fg">Password updated</h1>
          <p className="mt-1 text-sm text-muted">You can now sign in with your new password.</p>
          <Link href="/login" className="mt-5 inline-block">
            <Button>Go to sign in</Button>
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-xl font-semibold tracking-tight text-fg">Choose a new password</h1>
          <p className="mt-1 text-sm text-muted">At least 8 characters.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="New password" htmlFor="pw">
              <Input id="pw" type="password" autoComplete="new-password" icon={<Lock />} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <Field label="Confirm password" htmlFor="pw2">
              <Input id="pw2" type="password" autoComplete="new-password" icon={<Lock />} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </Field>
            {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">{error}</p>}
            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Update password
            </Button>
          </form>
        </>
      )}
    </motion.div>
  );
}
