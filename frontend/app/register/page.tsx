"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { registerAccount, resendVerificationEmail } from "@/lib/api";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useT();
  const { isConfigured } = getSupabaseConfig();

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = React.useState<string | null>(null);
  const [resendMessage, setResendMessage] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!isConfigured) {
      setError(t("Supabase environment variables are not configured in frontend/.env.local."));
      return;
    }

    if (password.length < 6) {
      setError(t("Password must be at least 6 characters."));
      return;
    }

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();

      const result = await registerAccount({
        full_name: fullName.trim(),
        email: normalizedEmail,
        password,
      });

      if (result.verification_required) {
        setPendingEmail(normalizedEmail);
        setResendMessage(null);
        return;
      }

      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to register."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!pendingEmail) return;
    setResending(true);
    setError(null);
    setResendMessage(null);
    try {
      const res = await resendVerificationEmail(pendingEmail);
      setResendMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to resend verification email."));
    } finally {
      setResending(false);
    }
  }

  if (pendingEmail) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="absolute right-4 top-4 flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle compact />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-brand">
              <Mail className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl">{t("Verify your email")}</CardTitle>
            <CardDescription>
              {t("We sent a verification link to")}{" "}
              <span className="font-medium text-foreground">{pendingEmail}</span>.
              {t("Open the link in your inbox to activate your account.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error ? <Alert variant="destructive">{error}</Alert> : null}
            {resendMessage ? (
              <Alert variant="success">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{resendMessage}</span>
                </div>
              </Alert>
            ) : null}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={resending}
              onClick={() => void handleResend()}
            >
              {resending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Sending email...")}
                </>
              ) : (
                t("Resend verification email")
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              {t("Already verified?")}{" "}
              <Link href="/login" className="font-medium text-brand hover:underline">
                {t("Sign in")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher compact />
        <ThemeToggle compact />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="pb-2">
            <Link href="/">
              <BizMateLogo size="sm" />
            </Link>
          </div>
          <CardTitle className="text-xl">{t("Create your account")}</CardTitle>
          <CardDescription>
            {t("Register as a business owner to set up your Sri Lankan SME profile.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isConfigured ? (
            <Alert variant="warning">
              {t("Supabase credentials are not configured yet. Add")}{" "}
              <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
              <code className="font-mono text-xs">frontend/.env.local</code>.
            </Alert>
          ) : null}

          {error ? <Alert variant="destructive">{error}</Alert> : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">{t("Full name")}</Label>
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                required
                placeholder="Kasun Perera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">{t("Email")}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                placeholder="owner@lankamart.lk"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t("Password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder={t("At least 6 characters")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Creating account...")}
                </>
              ) : (
                <>
                  {t("Create account")}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {t("Already have an account?")}{" "}
            <Link href="/login" className="font-medium text-brand hover:underline">
              {t("Sign in")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
