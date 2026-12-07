import * as React from "react";
import { Building2, Loader2 } from "lucide-react";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES, type AppLanguage, type Business } from "@bizmate/shared";
import { api } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";

export function OnboardingView({
  language,
  onChangeLanguage,
  token,
  canCancel,
  onCreated,
  onCancel,
}: {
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
      const created = await api.createBusiness(token, {
        business_name: businessName.trim(),
        business_type: businessType,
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
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-7 shadow-xl">
        <div className="flex items-center justify-between pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-brand">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2">
            <div role="group" aria-label={t("Select language")} className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/60 p-1">
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "si", label: "සිං" },
                  { code: "ta", label: "தமி" },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLanguage(item.code)}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold ${
                    language === item.code
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              ))}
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
            <select
              id="onbType"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            >
              {BUSINESS_TYPES.map((businessType) => (
                <option key={businessType} value={businessType}>
                  {t(businessType)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="onbCurrency">
              {t("Currency")}
            </label>
            <select
              id="onbCurrency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {t(c.label)}
                </option>
              ))}
            </select>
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
