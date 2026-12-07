"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Building2, Loader2 } from "lucide-react";
import { createBusiness } from "@/lib/api";
import { setActiveBusinessCookie } from "@/lib/active-business";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES } from "@/lib/constants";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { LocalizedText } from "@/components/shared/localized-page-header";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

function OnboardingForm() {
  const { t } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAdditionalBusiness = searchParams.get("new") === "1";
  const { isConfigured } = getSupabaseConfig();

  const [businessName, setBusinessName] = React.useState("");
  const [selectedType, setSelectedType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [customType, setCustomType] = React.useState("");
  const [currency, setCurrency] = React.useState("LKR");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const effectiveType =
    selectedType === "Other Small Business" && customType.trim()
      ? customType.trim()
      : selectedType;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isConfigured) {
      setError(t("Supabase environment variables are not configured."));
      return;
    }

    const trimmedName = businessName.trim();
    if (!trimmedName) {
      setError(t("Please enter your business name."));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        router.push("/login");
        return;
      }

      const created = await createBusiness(session.access_token, {
        business_name: trimmedName,
        business_type: effectiveType,
        currency,
      });

      setActiveBusinessCookie(created.id);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to create business profile."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-lg">
      <CardHeader className="space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-brand">
            <Building2 className="h-5 w-5" />
          </div>
          {isAdditionalBusiness ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("Back to dashboard")}
            </Link>
          ) : null}
        </div>
        <CardTitle className="pt-2 text-xl">
          {isAdditionalBusiness ? t("Create another business") : t("Set up your business profile")}
        </CardTitle>
        <CardDescription>
          {isAdditionalBusiness
            ? t("Add another business under your owner account. Each business keeps its own separate ledger and receipts.")
            : t("Tell BizMate AI about your business. All records default to Sri Lankan Rupees (LKR).")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <Alert variant="destructive">{error}</Alert> : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="businessName">{t("Business name")}</Label>
            <Input
              id="businessName"
              type="text"
              required
              maxLength={120}
              placeholder={t("e.g., Lanka Mart")}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="businessType">{t("Business type")}</Label>
            <select
              id="businessType"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-input bg-card px-4 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-300 ease-organic focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
            >
              {BUSINESS_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(type)}
                </option>
              ))}
            </select>
          </div>

          {selectedType === "Other Small Business" ? (
            <div className="space-y-2">
              <Label htmlFor="customBusinessType">{t("Custom business type (optional)")}</Label>
              <Input
                id="customBusinessType"
                type="text"
                maxLength={80}
                placeholder={t("e.g., Mobile Phone Repair")}
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="currency">{t("Currency")}</Label>
            <select
              id="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-input bg-card px-4 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-300 ease-organic focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
            >
              {SUPPORTED_CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {t(item.label)}
                </option>
              ))}
            </select>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Saving business...")}
              </>
            ) : isAdditionalBusiness ? (
              t("Create business & switch")
            ) : (
              t("Continue to dashboard")
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function OnboardingPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher compact />
        <ThemeToggle compact />
      </div>
      <React.Suspense fallback={<div className="text-sm text-muted-foreground"><LocalizedText source="Loading..." /></div>}>
        <OnboardingForm />
      </React.Suspense>
    </div>
  );
}
