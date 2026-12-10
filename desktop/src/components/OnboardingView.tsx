import * as React from "react";
import { Building2, Loader2, Moon, Sun } from "lucide-react";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES, type AppLanguage, type Business } from "@bizmate/shared";
import { api } from "@/lib/api";
import { translateDesktopText, type ThemeMode } from "@/lib/preferences";
import { SettingsSelect } from "@/components/SettingsSelect";

export function OnboardingView({
  theme,
  onToggleTheme,
  language,
  onChangeLanguage,
  token,
  canCancel,
  onCreated,
  onCancel,
}: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  language: AppLanguage;
  onChangeLanguage: (language: AppLanguage) => void;
  token: string;
  canCancel: boolean;
  onCreated: (business: Business) => void;
  onCancel?: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const [businessName, setBusinessName] = React.useState("");
  const [businessType, setBusinessType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [customBusinessType, setCustomBusinessType] = React.useState("");
  const [currency, setCurrency] = React.useState("LKR");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!businessName.trim()) {
      setError(t("Please enter your business name."));
      return;
    }
    setLoading(true);
    try {
      const effectiveType = businessType === "Other Small Business" && customBusinessType.trim()
        ? customBusinessType.trim()
        : businessType;
      const created = await api.createBusiness(token, {
        business_name: businessName.trim(),
        business_type: effectiveType,
        currency,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to create business."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <div role="group" aria-label={t("Select language")} className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1">
          {([
            { code: "en", label: "EN" },
            { code: "si", label: "සිං" },
            { code: "ta", label: "தமி" },
          ] as const).map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onChangeLanguage(item.code)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${
                language === item.code
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={t("Toggle theme")}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-secondary"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-7 shadow-xl">
        <div className="flex items-center justify-between pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-brand">
            <Building2 className="h-5 w-5" />
          </div>
          {canCancel && onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {t("Back to workspace")}
            </button>
          ) : null}
        </div>

        <h1 className="text-xl font-bold text-foreground">{t("Set up your business")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Each business keeps its own ledger, receipts, and AI assistant context.")}
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
            {error}
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="onbName">
              {t("Business name")}
            </label>
            <input
              id="onbName"
              required
              maxLength={120}
              placeholder={t("e.g., Lanka Mart")}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="onbType">
              {t("Business type")}
            </label>
            <SettingsSelect
              value={businessType}
              options={BUSINESS_TYPES.map((type) => ({ value: type, label: t(type) }))}
              label={t("Business type")}
              onChange={setBusinessType}
            />
          </div>

          {businessType === "Other Small Business" ? (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground" htmlFor="onbCustomType">
                {t("Custom business type (optional)")}
              </label>
              <input
                id="onbCustomType"
                type="text"
                maxLength={80}
                placeholder={t("e.g., Mobile Phone Repair")}
                value={customBusinessType}
                onChange={(e) => setCustomBusinessType(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="onbCurrency">
              {t("Currency")}
            </label>
            <SettingsSelect
              value={currency}
              options={SUPPORTED_CURRENCIES.map((item) => ({ value: item.code, label: t(item.label) }))}
              label={t("Currency")}
              onChange={setCurrency}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Creating business...")}
              </>
            ) : (
              t("Continue to workspace")
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
