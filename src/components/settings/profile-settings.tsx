"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { ImageUpload } from "@/components/ui/image-upload";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";

export function ProfileSettings({ me }: { me: { name: string; email: string; avatar: string } }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState(me);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [changing, setChanging] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch("/settings/profile", f);
      toast.success("Profile updated");
      router.refresh();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error("New passwords do not match");
    setChanging(true);
    try {
      await api.post("/settings/password", { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success("Password changed. Other devices have been signed out.");
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={saveProfile}>
        <Card>
          <CardHeader title="Your profile" description="How you appear to other admins." />
          <div className="space-y-4 p-5">
            <Field label="Profile picture">
              <ImageUpload value={f.avatar} onChange={(avatar) => setF((s) => ({ ...s, avatar }))} name={f.name} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <Input required value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
              </Field>
              <Field label="Email">
                <Input required type="email" value={f.email} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end border-t border-border px-5 py-3">
            <Button type="submit" loading={saving}>
              Save profile
            </Button>
          </div>
        </Card>
      </form>

      <form onSubmit={changePassword}>
        <Card>
          <CardHeader title="Change password" description="At least 8 characters. Changing it signs out your other sessions." />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label="Current password">
              <Input required type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw((s) => ({ ...s, currentPassword: e.target.value }))} />
            </Field>
            <Field label="New password">
              <Input required minLength={8} type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw((s) => ({ ...s, newPassword: e.target.value }))} />
            </Field>
            <Field label="Confirm new password">
              <Input required minLength={8} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((s) => ({ ...s, confirm: e.target.value }))} />
            </Field>
          </div>
          <div className="flex justify-end border-t border-border px-5 py-3">
            <Button type="submit" loading={changing}>
              Update password
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
