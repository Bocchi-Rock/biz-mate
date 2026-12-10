"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import {
  registerAccount,
  getPasswordResetStatus,
  requestPasswordReset,
  resendVerificationEmail,
} from "@/lib/api";
import { Alert } from "@/components/ui/alert";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { useT } from "@/lib/i18n";
import { isStrongPassword, PASSWORD_REQUIREMENT } from "@bizmate/shared";

type AuthMode = "login" | "register" | "forgot";

function AuthCard({ initialMode }: { initialMode: Exclude<AuthMode, "forgot"> }) {
  const { t } = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const queryError = searchParams.get("error");
  const isVerified = searchParams.get("verified") === "1";
  const { isConfigured } = getSupabaseConfig();

  const [mode, setMode] = React.useState<AuthMode>(initialMode);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(queryError);
  const [notice, setNotice] = React.useState<string | null>(
    isVerified ? t("Email verified! Sign in to continue.") : null
  );
  const [pendingVerifyEmail, setPendingVerifyEmail] = React.useState<string | null>(null);
  const [backendDebug, setBackendDebug] = React.useState(false);

  React.useEffect(() => {
    if (mode !== "forgot") return;
    void getPasswordResetStatus()
      .then((status) => setBackendDebug(status.debug))
      .catch(() => setBackendDebug(false));
  }, [mode]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError(t("Please enter your email address."));
      return;
    }

    if (mode === "register" && password !== confirmPassword) {
      setError(t("Passwords do not match."));
      return;
    }

    if (mode === "register" && !isStrongPassword(password)) {
      setError(t(PASSWORD_REQUIREMENT));
      return;
    }

    if (mode !== "forgot" && !isConfigured) {
      setError(t("Supabase environment variables are not configured in frontend/.env.local."));
      return;
    }

    setLoading(true);
    try {
      if (mode === "forgot") {
        const result = await requestPasswordReset(normalizedEmail);
        setNotice(result.message);
        return;
      }

      if (mode === "register") {
        const result = await registerAccount({
          full_name: fullName.trim(),
          email: normalizedEmail,
          password,
        });
        if (result.verification_required) {
          setPendingVerifyEmail(normalizedEmail);
          setNotice(result.message || t("Verification email sent. Check your inbox."));
          return;
        }
      }

      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        if (signInError.message.toLowerCase().includes("confirm")) {
          setPendingVerifyEmail(normalizedEmail);
        }
        return;
      }

      router.push(mode === "register" ? "/onboarding" : redirectTo);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "register"
            ? t("Failed to register.")
            : mode === "forgot"
              ? t("Unable to send password reset email.")
              : t("Failed to sign in.")
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingVerifyEmail) return;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const result = await resendVerificationEmail(pendingVerifyEmail);
      setNotice(result.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Unable to resend verification email.")
      );
    } finally {
      setResending(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(16,185,129,0.16),transparent_70%)]"
      />
      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <LanguageSwitcher compact />
        <ThemeToggle compact />
      </div>

      <section
        aria-labelledby="web-auth-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-center gap-3 pb-5">
          <Link href="/" aria-label={t("Home")}>
            <BizMateLogo size="md" iconOnly />
          </Link>
          <div>
            <h1 id="web-auth-title" className="text-lg font-bold text-foreground">
              BizMate AI
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === "login"
                ? t("Enter your email and password to access your ledger and AI tools.")
                : mode === "register"
                  ? t("Register as a business owner to set up your Sri Lankan SME profile.")
                  : t("We'll send a password reset link to your email address.")}
            </p>
          </div>
        </div>

        {mode === "forgot" ? (
          <div className="mb-5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <KeyRound className="size-4 text-brand" />
              {t("Reset your password")}
            </span>
            <button
              type="button"
              onClick={() => changeMode("login")}
              className="cursor-pointer text-xs font-medium text-brand hover:underline"
            >
              {t("Back to sign in")}
            </button>
          </div>
        ) : (
          <div
            role="group"
            aria-label={t("Sign in")}
            className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1"
          >
            {(["login", "register"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={mode === tab}
                onClick={() => changeMode(tab)}
                className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === tab
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab === "login" ? t("Sign in") : t("Create account")}
              </button>
            ))}
          </div>
        )}

        {!isConfigured && mode !== "forgot" ? (
          <Alert variant="warning" className="mb-4">
            {t("Supabase environment variables are not configured in frontend/.env.local.")}
          </Alert>
        ) : null}
        {mode === "forgot" && backendDebug ? (
          <Alert variant="warning" className="mb-4">
            {t("Password reset email delivery is disabled while DEBUG=true. Configure Resend before using this flow.")}
          </Alert>
        ) : null}
        {error ? <Alert variant="destructive" className="mb-4">{error}</Alert> : null}
        {notice ? <Alert variant="success" className="mb-4">{notice}</Alert> : null}

        {pendingVerifyEmail && mode !== "forgot" ? (
          <Button
            type="button"
            variant="outline"
            className="mb-4 w-full"
            disabled={resending}
            onClick={() => void handleResendVerification()}
          >
            <Mail className="size-4" />
            {resending ? t("Sending...") : t("Resend verification email")}
          </Button>
        ) : null}

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          {mode === "register" ? (
            <div className="space-y-1.5">
              <Label htmlFor="authFullName">{t("Full name")}</Label>
              <Input
                id="authFullName"
                type="text"
                autoComplete="name"
                required
                placeholder="Kasun Perera"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="authEmail">{mode === "forgot" ? t("Account email") : t("Email")}</Label>
            <Input
              id="authEmail"
              type="email"
              autoComplete="email"
              required
              placeholder="owner@lankamart.lk"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          {mode !== "forgot" ? (
            <div className="space-y-1.5">
              <Label htmlFor="authPassword">{t("Password")}</Label>
              <div className="relative">
                <Input
                  id="authPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  required
                  minLength={mode === "register" ? 8 : undefined}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="pr-11"
                />
                <button
                  type="button"
                  aria-label={t(showPassword ? "Hide password" : "Show password")}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {mode === "register" ? (
                <p className="text-xs text-muted-foreground">{t(PASSWORD_REQUIREMENT)}</p>
              ) : null}
              {mode === "login" ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => changeMode("forgot")}
                    className="cursor-pointer text-xs font-medium text-brand hover:underline"
                  >
                    {t("Forgot password?")}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {mode === "register" ? (
            <div className="space-y-1.5">
              <Label htmlFor="authConfirmPassword">{t("Password confirmation")}</Label>
              <div className="relative">
                <Input
                  id="authConfirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="pr-11"
                />
                <button
                  type="button"
                  aria-label={t(showConfirmPassword ? "Hide password" : "Show password")}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {mode === "login"
                  ? t("Signing in...")
                  : mode === "register"
                    ? t("Creating account...")
                    : t("Sending...")}
              </>
            ) : (
              <>
                {mode === "login"
                  ? t("Sign in")
                  : mode === "register"
                    ? t("Create account")
                    : t("Send reset link")}
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </form>

      </section>
    </main>
  );
}

export function AuthPage({
  initialMode,
}: {
  initialMode: Exclude<AuthMode, "forgot">;
}) {
  const { t } = useT();
  return (
    <React.Suspense
      fallback={<div className="text-sm text-muted-foreground">{t("Loading...")}</div>}
    >
      <AuthCard initialMode={initialMode} />
    </React.Suspense>
  );
}
