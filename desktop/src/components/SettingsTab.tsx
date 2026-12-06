import * as React from "react";
import { Save, Trash2 } from "lucide-react";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES, type Business } from "@bizmate/shared";
import { api } from "@/lib/api";

export function SettingsTab({
  activeBusiness,
  businesses,
  token,
  onReload,
}: {
  activeBusiness: Business;
  businesses: Business[];
  token: string;
  onReload: (preferredBusinessId?: string) => Promise<void>;
}) {
  const [name, setName] = React.useState(activeBusiness.business_name);
  const [bizType, setBizType] = React.useState(activeBusiness.business_type);
  const [currency, setCurrency] = React.useState(activeBusiness.currency);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [confirmDeleteText, setConfirmDeleteText] = React.useState("");
  const [showDelete, setShowDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await api.updateBusiness(activeBusiness.id, token, {
        business_name: name.trim(),
        business_type: bizType.trim(),
        currency,
      });
      setNotice("Business settings updated.");
      await onReload(activeBusiness.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update business.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (businesses.length <= 1) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteBusiness(activeBusiness.id, token);
      const fallback = businesses.find((b) => b.id !== activeBusiness.id);
      setShowDelete(false);
      setConfirmDeleteText("");
      await onReload(fallback?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete business.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {notice ? (
        <div className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs font-medium text-accent-foreground">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-foreground">Active Business Settings</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Business name"
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          />
          <select
            value={bizType}
            onChange={(e) => setBizType(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          >
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
            {!(BUSINESS_TYPES as readonly string[]).includes(bizType) ? (
              <option value={bizType}>{bizType}</option>
            ) : null}
          </select>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save changes"}
        </button>
      </form>

      <div className="rounded-2xl border border-destructive/30 bg-card p-6 shadow-sm">
        <h2 className="text-base font-bold text-destructive">Delete Business</h2>
        {businesses.length <= 1 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            You must keep at least one business on your account. Add another business first.
          </p>
        ) : !showDelete ? (
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className="mt-3 inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
          >
            <Trash2 className="h-4 w-4" />
            Delete {activeBusiness.business_name}
          </button>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-muted-foreground">
              Type <strong>{activeBusiness.business_name}</strong> to confirm permanent deletion:
            </p>
            <input
              value={confirmDeleteText}
              onChange={(e) => setConfirmDeleteText(e.target.value)}
              placeholder={activeBusiness.business_name}
              className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={
                  deleting ||
                  confirmDeleteText.trim() !== activeBusiness.business_name.trim()
                }
                onClick={() => void handleDelete()}
                className="h-10 cursor-pointer rounded-xl bg-destructive px-4 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => setShowDelete(false)}
                className="h-10 cursor-pointer rounded-xl border border-input bg-card px-4 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
