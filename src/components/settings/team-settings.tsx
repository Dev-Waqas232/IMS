"use client";
import { Check, Copy, KeyRound, Trash2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Avatar } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { AdminDTO } from "@/types";

export function TeamSettings({ admins, meId }: { admins: AdminDTO[]; meId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<AdminDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetLink, setResetLink] = useState<{ name: string; url: string } | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.delete(`/admins/${removing.id}`);
      toast.success("Admin removed");
      setRemoving(null);
      router.refresh();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const generateLink = async (a: AdminDTO) => {
    setLinkFor(a.id);
    try {
      const { data } = await api.post(`/admins/${a.id}/reset-link`);
      setResetLink({ name: a.name, url: data.url });
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setLinkFor(null);
    }
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Team"
          description="Everyone listed here has full admin access."
          action={
            <Button size="sm" onClick={() => setInviting(true)}>
              <UserPlus className="h-3.5 w-3.5" /> Invite admin
            </Button>
          }
        />
        <ul className="divide-y divide-border">
          {admins.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={a.name} src={a.avatar} size={38} />
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate text-sm font-medium text-fg">
                    {a.name} {a.id === meId && <Badge tone="primary">You</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {a.email} · {a.lastLoginAt ? `last sign-in ${formatDate(a.lastLoginAt)}` : "never signed in"}
                  </p>
                </div>
              </div>
              {a.id !== meId && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" loading={linkFor === a.id} onClick={() => generateLink(a)}>
                    {linkFor !== a.id && <KeyRound className="h-3.5 w-3.5" />} Reset link
                  </Button>
                  <Button variant="ghost" size="sm" className="hover:text-rose-600" onClick={() => setRemoving(a)}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <InviteModal open={inviting} onClose={() => setInviting(false)} />

      <Modal open={!!resetLink} onClose={() => setResetLink(null)} title="Password reset link" description={`Share this with ${resetLink?.name}. It works once and expires in 24 hours.`} size="md">
        {resetLink && <CopyField value={resetLink.url} />}
      </Modal>

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={busy}
        title="Remove admin?"
        confirmLabel="Remove"
        message={
          <>
            <span className="font-medium text-fg">{removing?.name}</span> will lose access immediately.
          </>
        }
      />
    </>
  );
}

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
      <Button variant="outline" onClick={copy}>
        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

function InviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const close = () => {
    setF({ name: "", email: "", password: "" });
    setCreated(null);
    onClose();
  };

  const generate = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const arr = new Uint32Array(12);
    crypto.getRandomValues(arr);
    setF((s) => ({ ...s, password: Array.from(arr, (n) => chars[n % chars.length]).join("") }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/admins", f);
      toast.success(`${f.name} added to the team`);
      setCreated({ email: f.email, password: f.password });
      router.refresh();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="Invite admin" description="Create an account with an email and password, then share the credentials." size="sm">
      {created ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">Account created. Share these sign-in details securely:</p>
          <CopyField value={`Email: ${created.email}\nPassword: ${created.password}`} />
          <p className="text-xs text-muted">They can change their password from Settings → Profile.</p>
          <div className="flex justify-end pt-2">
            <Button onClick={close}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Name">
            <Input required autoFocus value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
          </Field>
          <Field label="Email">
            <Input required type="email" value={f.email} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} />
          </Field>
          <Field label="Password" hint="Min 8 characters">
            <div className="flex gap-2">
              <Input required minLength={8} type="text" autoComplete="new-password" value={f.password} onChange={(e) => setF((s) => ({ ...s, password: e.target.value }))} className="font-mono" />
              <Button variant="outline" onClick={generate}>
                Generate
              </Button>
            </div>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Create admin
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
