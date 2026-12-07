"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, Loader2, Mail } from "lucide-react";
import { requestPasswordReset, resendVerificationEmail } from "@/lib/api";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LocalizedText } from "@/components/shared/localized-page-header";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

function LoginForm() {
  const { t } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const queryError = searchParams.get("error");
  const isVerified = searchParams.get("verified") === "1";
  const { isConfigured } = getSupabaseConfig();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(queryError);
  const [notice, setNotice] = React.useState<string | null>(
    isVerified ? t("Email verified! Sign in to continue.") : null
  );
  const [showResend, setShowResend] = React.useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const [sendingReset, setSendingReset] = React.useState(false);
  const [resetError, setResetError] = React.useState<string | null>(null);
  const [resetNotice, setResetNotice] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setShowResend(false);

    if (!isConfigured) {
      setError(t("Supabase environment variables are not configured in frontend/.env.local."));
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        if (signInError.message.toLowerCase().includes("confirm")) {
          setShowResend(true);
        }
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to sign in."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    const cleaned = email.trim().toLowerCase();
    if (!cleaned) {
      setError(t("Enter your email address first to resend the verification email."));
      return;
    }
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await resendVerificationEmail(cleaned);
      setNotice(res.message);
      setShowResend(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to resend verification email."));
    } finally {
      setResending(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResetError(null);
    setResetNotice(null);

    const cleaned = resetEmail.trim().toLowerCase();
    if (!cleaned) {
      setResetError(t("Please enter your email address."));
      return;
    }

    setSendingReset(true);
    try {
      const res = await requestPasswordReset(cleaned);
      setResetNotice(res.message);
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : t("Unable to send password reset email.")
      );
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <>
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="pb-2">
            <Link href="/">
              <BizMateLogo size="sm" />
            </Link>
          </div>
          <CardTitle className="text-xl">{t("Sign in to your business")}</CardTitle>
          <CardDescription>
            {t("Enter your email and password to access your ledger and AI tools.")}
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

          {notice ? <Alert variant="success">{notice}</Alert> : null}
          {error ? <Alert variant="destructive">{error}</Alert> : null}
          {showResend ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              disabled={resending}
              onClick={() => void handleResend()}
            >
              {resending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Sending verification email...")}
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" />
                  {t("Resend verification email")}
                </>
              )}
            </Button>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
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
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("Password")}</Label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email.trim());
                    setResetError(null);
                    setResetNotice(null);
                    setForgotOpen(true);
                  }}
                  className="text-xs font-medium text-brand hover:underline cursor-pointer"
                >
                  {t("Forgot password?")}
                </button>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Signing in...")}
                </>
              ) : (
                <>
                  {t("Sign in")}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            {t("New to BizMate AI?")}{" "}
            <Link
              href="/register"
              className="font-medium text-brand hover:underline"
            >
              {t("Create an account")}
            </Link>
          </p>
        </CardContent>
      </Card>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand" />
              {t("Reset your password")}
            </DialogTitle>
            <DialogDescription>
              {t("We'll send a password reset link to your email address.")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {resetError ? <Alert variant="destructive">{resetError}</Alert> : null}
            {resetNotice ? <Alert variant="success">{resetNotice}</Alert> : null}

            <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="resetEmail">{t("Account email")}</Label>
                <Input
                  id="resetEmail"
                  type="email"
                  required
                  placeholder="owner@lankamart.lk"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForgotOpen(false)}
                >
                  {t("Cancel")}
                </Button>
                <Button type="submit" disabled={sendingReset}>
                  {sendingReset ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("Sending...")}
                    </>
                  ) : (
                    t("Send reset link")
                  )}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher compact />
        <ThemeToggle compact />
      </div>
      <React.Suspense fallback={<div className="text-sm text-muted-foreground"><LocalizedText source="Loading..." /></div>}>
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
