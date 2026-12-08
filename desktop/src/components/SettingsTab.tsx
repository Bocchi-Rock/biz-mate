import * as React from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  Check,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  User,
} from "lucide-react";
import {
  BUSINESS_TYPES,
  SUPPORTED_CURRENCIES,
  type AppLanguage,
  type Business,
  type HealthResponse,
} from "@bizmate/shared";
import { api } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";
import { SettingsSelect } from "./SettingsSelect";

const CUSTOM_TYPE_VALUE = "__custom__";

function resolveType(value: string) {
  return (BUSINESS_TYPES as readonly string[]).includes(value)
    ? { selected: value, custom: "" }
    : { selected: CUSTOM_TYPE_VALUE, custom: value };
}

export function SettingsTab({
  activeBusiness,
  businesses,
  token,
  email,
  language,
  initialFullName,
  onReload,
}: {
  activeBusiness: Business;
  businesses: Business[];
  token: string;
  email: string;
  language: AppLanguage;
  initialFullName: string;
  onReload: (preferredBusinessId?: string) => Promise<void>;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const initialType = resolveType(activeBusiness.business_type);
  const [name, setName] = React.useState(activeBusiness.business_name);
  const [selectedType, setSelectedType] = React.useState(initialType.selected);
  const [customType, setCustomType] = React.useState(initialType.custom);
  const [currency, setCurrency] = React.useState(activeBusiness.currency);
  const [fullName, setFullName] = React.useState(initialFullName);
  const [newBusinessName, setNewBusinessName] = React.useState("");
  const [newBusinessType, setNewBusinessType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [newCustomType, setNewCustomType] = React.useState("");
  const [newCurrency, setNewCurrency] = React.useState("LKR");
  const [showNewForm, setShowNewForm] = React.useState(false);
  const [showDelete, setShowDelete] = React.useState(false);
  const [confirmDeleteText, setConfirmDeleteText] = React.useState("");
  const [showDeleteAccount, setShowDeleteAccount] = React.useState(false);
  const [confirmDeleteAccountEmail, setConfirmDeleteAccountEmail] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [accountDeletionEmailSent, setAccountDeletionEmailSent] = React.useState(false);
  const [accountDeletionLinkTtlMinutes, setAccountDeletionLinkTtlMinutes] =
    React.useState(30);
  const [deleteAccountError, setDeleteAccountError] = React.useState<string | null>(null);
  const [savingBusiness, setSavingBusiness] = React.useState(false);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = React.useState(true);
  const deleteAccountEmailMatches =
    confirmDeleteAccountEmail.trim().toLowerCase() === email.trim().toLowerCase();

  const checkHealth = React.useCallback(async () => {
    setCheckingHealth(true);
    setHealthError(null);
    try {
      setHealth(await api.checkBackendHealth());
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error
          ? err.message
          : translateDesktopText(language, "Unable to reach FastAPI backend.")
      );
    } finally {
      setCheckingHealth(false);
    }
  }, [language]);

  React.useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  async function handleSaveBusiness(event: React.FormEvent) {
    event.preventDefault();
    const resolvedType = selectedType === CUSTOM_TYPE_VALUE ? customType.trim() : selectedType;
    if (!name.trim() || !resolvedType) {
      setError(t("Business name and type are required."));
      return;
    }
    setError(null);
    setNotice(null);
    setSavingBusiness(true);
    try {
      await api.updateBusiness(activeBusiness.id, token, {
        business_name: name.trim(),
        business_type: resolvedType,
        currency,
      });
      setNotice(t("Business settings saved."));
      await onReload(activeBusiness.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to update business settings."));
    } finally {
      setSavingBusiness(false);
    }
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!fullName.trim()) {
      setError(t("Full name cannot be blank."));
      return;
    }
    setError(null);
    setNotice(null);
    setSavingProfile(true);
    try {
      await api.updateMyProfile(token, { full_name: fullName.trim() });
      setNotice(t("Owner profile updated."));
      await onReload(activeBusiness.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to update owner profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateBusiness(event: React.FormEvent) {
    event.preventDefault();
    const resolvedType =
      newBusinessType === CUSTOM_TYPE_VALUE ? newCustomType.trim() : newBusinessType;
    if (!newBusinessName.trim() || !resolvedType) {
      setError(t("Business name and type are required."));
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const created = await api.createBusiness(token, {
        business_name: newBusinessName.trim(),
        business_type: resolvedType,
        currency: newCurrency,
      });
      setShowNewForm(false);
      setNewBusinessName("");
      setNewCustomType("");
      await onReload(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to create business."));
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteBusiness() {
    if (
      businesses.length <= 1 ||
      confirmDeleteText.trim() !== activeBusiness.business_name.trim()
    ) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await api.deleteBusiness(activeBusiness.id, token);
      const fallback = businesses.find((business) => business.id !== activeBusiness.id);
      setShowDelete(false);
      setConfirmDeleteText("");
      await onReload(fallback?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to delete business."));
    } finally {
      setDeleting(false);
    }
  }

  async function handleRequestAccountDeletionConfirmation() {
    if (!deleteAccountEmailMatches) return;
    setDeletingAccount(true);
    setDeleteAccountError(null);
    setAccountDeletionEmailSent(false);
    try {
      const result = await api.requestAccountDeletionConfirmation(
        token,
        confirmDeleteAccountEmail.trim()
      );
      setAccountDeletionLinkTtlMinutes(result.expires_in_minutes);
      setAccountDeletionEmailSent(true);
    } catch (err) {
      setDeleteAccountError(
        err instanceof Error ? err.message : t("Unable to send confirmation email.")
      );
    } finally {
      setDeletingAccount(false);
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

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2.5 text-sm">
          <Activity className="h-4 w-4 text-primary" />
          <span className="font-medium">{t("Backend API:")}</span>
          {checkingHealth ? (
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs">{t("Checking /health...")}</span>
          ) : health ? (
            <span className="rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">
              {t("Connected ({status} · {environment})", { status: health.status, environment: health.environment })}
            </span>
          ) : (
            <span className="rounded-full bg-destructive px-2.5 py-1 text-xs text-destructive-foreground">
              {t("Offline")}
            </span>
          )}
          {healthError ? <span className="text-xs text-destructive">{healthError}</span> : null}
        </div>
        <button
          type="button"
          onClick={() => void checkHealth()}
          disabled={checkingHealth}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-3 text-xs font-semibold disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? "animate-spin" : ""}`} />
          {t("Check")}
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={(event) => void handleSaveBusiness(event)}
          className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold">{t("Active Business Details")}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("Customize your business name, category, and display currency.")}
          </p>
          <label className="block space-y-2 text-xs font-semibold">
            {t("Business Name")}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              required
              className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
            />
          </label>
          <label className="block space-y-2 text-xs font-semibold">
            {t("Business Type")}
            <SettingsSelect
              label={t("Business Type")}
              value={selectedType}
              onChange={setSelectedType}
              options={[
                ...BUSINESS_TYPES.map((type) => ({ value: type, label: t(type) })),
                { value: CUSTOM_TYPE_VALUE, label: t("Custom business type...") },
              ]}
            />
          </label>
          {selectedType === CUSTOM_TYPE_VALUE ? (
            <label className="block space-y-2 text-xs font-semibold">
              {t("Custom Business Type")}
              <input
                value={customType}
                onChange={(event) => setCustomType(event.target.value)}
                maxLength={80}
                required
                placeholder={t("e.g., Bakery & Pastry Shop")}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
              />
            </label>
          ) : null}
          <label className="block space-y-2 text-xs font-semibold">
            {t("Currency")}
            <SettingsSelect
              label={t("Currency")}
              value={currency}
              onChange={setCurrency}
              options={[
                ...SUPPORTED_CURRENCIES.map((item) => ({
                  value: item.code,
                  label: t(item.label),
                })),
                ...(!SUPPORTED_CURRENCIES.some((item) => item.code === currency)
                  ? [{ value: currency, label: currency }]
                  : []),
              ]}
            />
            <span className="block text-xs font-normal text-muted-foreground">
              {t("Changing currency updates display labels without converting existing recorded amounts.")}
            </span>
          </label>
          <button
            type="submit"
            disabled={savingBusiness}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {savingBusiness ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingBusiness ? t("Saving...") : t("Save Business Settings")}
          </button>
        </form>

        <form
          onSubmit={(event) => void handleSaveProfile(event)}
          className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-brand" />
            <h2 className="text-base font-bold">{t("Owner Account")}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("All businesses below are managed under your owner account.")}
          </p>
          <label className="block space-y-2 text-xs font-semibold">
            {t("Owner Full Name")}
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              maxLength={120}
              required
              placeholder={t("Your full name")}
              className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
            />
          </label>
          <label className="block space-y-2 text-xs font-semibold">
            {t("Email Address")}
            <input value={email} disabled className="h-11 w-full rounded-xl border border-input bg-secondary px-4 text-sm font-normal disabled:opacity-70" />
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-input bg-card px-4 text-xs font-semibold disabled:opacity-50"
          >
            {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {savingProfile ? t("Updating...") : t("Save Owner Name")}
          </button>
        </form>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">{t("Your Businesses ({count})", { count: businesses.length })}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Switch between your businesses or add a new business under the same owner account.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewForm((shown) => !shown)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            {showNewForm ? t("Cancel") : t("Add New Business")}
          </button>
        </div>

        {showNewForm ? (
          <form
            onSubmit={(event) => void handleCreateBusiness(event)}
            className="mt-4 space-y-4 rounded-xl border border-primary/30 bg-accent/40 p-4"
          >
            <p className="text-sm font-semibold">{t("Create a new business")}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-xs font-semibold">
                {t("Business Name")}
                <input
                  value={newBusinessName}
                  onChange={(event) => setNewBusinessName(event.target.value)}
                  maxLength={120}
                  required
                  className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                {t("Business Type")}
                <SettingsSelect
                  label={t("Business Type")}
                  value={newBusinessType}
                  onChange={setNewBusinessType}
                  options={[
                    ...BUSINESS_TYPES.map((type) => ({ value: type, label: t(type) })),
                    { value: CUSTOM_TYPE_VALUE, label: t("Custom business type...") },
                  ]}
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold">
                {t("Currency")}
                <SettingsSelect
                  label={t("Currency")}
                  value={newCurrency}
                  onChange={setNewCurrency}
                  options={SUPPORTED_CURRENCIES.map((item) => ({
                    value: item.code,
                    label: t(item.label),
                  }))}
                />
              </label>
            </div>
            {newBusinessType === CUSTOM_TYPE_VALUE ? (
              <label className="block space-y-1.5 text-xs font-semibold">
                {t("Custom Business Type")}
                <input
                  value={newCustomType}
                  onChange={(event) => setNewCustomType(event.target.value)}
                  maxLength={80}
                  required
                  className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal"
                />
              </label>
            ) : null}
            <button
              type="submit"
              disabled={creating}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {creating ? t("Creating...") : t("Create & Switch to Business")}
            </button>
          </form>
        ) : null}

        <div className="mt-4 divide-y divide-border rounded-xl border border-border">
          {businesses.map((business) => {
            const active = business.id === activeBusiness.id;
            return (
              <div key={business.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{business.business_name}</span>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs">{business.currency}</span>
                    {active ? <span className="rounded-full bg-primary px-2.5 py-1 text-xs text-primary-foreground">{t("Active")}</span> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{t(business.business_type)}</p>
                </div>
                {active ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                    <Check className="h-4 w-4" /> {t("Selected")}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onReload(business.id)}
                    className="h-8 rounded-lg border border-input px-3 text-xs font-semibold"
                  >
                    {t("Switch")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-destructive/30 bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-base font-bold">{t("Danger Zone")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Permanently delete the active business and all of its transactions and receipts.")}
        </p>
        {businesses.length <= 1 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {t("You must keep at least one business on your account. Add another business before deleting {business}.", { business: activeBusiness.business_name })}
          </p>
        ) : !showDelete ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {t("Delete {business} permanently. This action cannot be undone.", { business: activeBusiness.business_name })}
            </p>
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
            >
              <Trash2 className="h-4 w-4" /> {t("Delete business")}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4 rounded-2xl border border-destructive/30 bg-destructive/[0.04] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="size-4" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-destructive">
                  {t("Delete {business} permanently. This action cannot be undone.", {
                    business: activeBusiness.business_name,
                  })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("To confirm deletion of {business} and all its financial records, type its exact name below:", { business: activeBusiness.business_name })}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-destructive/20 bg-card px-3.5 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">{t("Business Name")}</p>
              <p className="mt-0.5 break-words text-sm font-semibold">{activeBusiness.business_name}</p>
            </div>
              <input
                value={confirmDeleteText}
                onChange={(event) => setConfirmDeleteText(event.target.value)}
                placeholder={activeBusiness.business_name}
                aria-label={t("Confirm business name for deletion")}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none focus-visible:border-destructive focus-visible:ring-[3px] focus-visible:ring-destructive/20"
              />
              <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={deleting || confirmDeleteText.trim() !== activeBusiness.business_name.trim()}
                onClick={() => void handleDeleteBusiness()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-destructive px-4 text-xs font-semibold text-destructive-foreground disabled:opacity-50"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deleting ? t("Deleting...") : t("Permanently delete business")}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setShowDelete(false);
                  setConfirmDeleteText("");
                }}
                className="h-10 rounded-xl border border-input bg-card px-4 text-xs font-semibold disabled:opacity-50"
              >
                {t("Cancel")}
              </button>
            </div>
          </div>
        )}
        <div className="mt-6 space-y-4 border-t border-destructive/20 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-2xl text-sm text-muted-foreground">
              {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
            </p>
            {!showDeleteAccount ? (
              <button
                type="button"
                onClick={() => {
                  setShowDeleteAccount(true);
                  setConfirmDeleteAccountEmail("");
                  setDeleteAccountError(null);
                  setAccountDeletionEmailSent(false);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
              >
                <Trash2 className="h-4 w-4" /> {t("Disband account")}
              </button>
            ) : null}
          </div>
          {showDeleteAccount ? (
            <div className="space-y-4 rounded-2xl border border-destructive/30 bg-destructive/[0.04] p-4 sm:p-5">
              {deleteAccountError ? (
                <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {deleteAccountError}
                </div>
              ) : null}
              {accountDeletionEmailSent ? (
                <div role="status" className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-sm text-accent-foreground">
                  {t("Confirmation email sent. Open the link in your inbox to complete account deletion.")}
                  <p className="mt-1">
                    {t("This link expires in {minutes} minutes.", {
                      minutes: accountDeletionLinkTtlMinutes,
                    })}
                  </p>
                </div>
              ) : null}
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-4" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-destructive">
                    {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("Type your account email to confirm permanent deletion.")}
                  </p>
                  <p className="break-all text-sm font-semibold">{email}</p>
                </div>
              </div>
              <input
                type="email"
                autoComplete="email"
                value={confirmDeleteAccountEmail}
                onChange={(event) => {
                  setConfirmDeleteAccountEmail(event.target.value);
                  setAccountDeletionEmailSent(false);
                  setDeleteAccountError(null);
                }}
                placeholder={email}
                aria-label={t("Type your account email to confirm permanent deletion.")}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none focus-visible:border-destructive focus-visible:ring-[3px] focus-visible:ring-destructive/20"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={!deleteAccountEmailMatches || deletingAccount}
                  onClick={() => void handleRequestAccountDeletionConfirmation()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-destructive px-4 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  {deletingAccount ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  {deletingAccount ? t("Sending confirmation email...") : t("Send confirmation email")}
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    setShowDeleteAccount(false);
                    setConfirmDeleteAccountEmail("");
                    setDeleteAccountError(null);
                    setAccountDeletionEmailSent(false);
                  }}
                  className="h-10 rounded-xl border border-input bg-card px-4 text-xs font-semibold disabled:opacity-50"
                >
                  {t("Cancel")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
