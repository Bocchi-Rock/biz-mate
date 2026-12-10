import * as React from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Mail, Moon, Sun } from "lucide-react";
import { isStrongPassword, PASSWORD_REQUIREMENT, type AppLanguage } from "@bizmate/shared";
import { api } from "@/lib/api";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { translateDesktopText, type ThemeMode } from "@/lib/preferences";

interface AuthModalProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onAuthenticated: () => void;
}

export function AuthModal({
  theme,
  onToggleTheme,
  language,
  onChangeLanguage,
  onAuthenticated,
}: AuthModalProps) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const [mode, setMode] = React.useState<"login" | "register" | "forgot">("login");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [pendingVerifyEmail, setPendingVerifyEmail] = React.useState<string | null>(null);
  const [backendDebug, setBackendDebug] = React.useState(false);

  React.useEffect(() => {
    if (mode !== "forgot") return;
    void api.getPasswordResetStatus()
      .then((status) => setBackendDebug(status.debug))
      .catch(() => setBackendDebug(false));
  }, [mode]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!isSupabaseConfigured) {
      setError(t("Desktop environment variables are not configured in desktop/.env."));
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) {
        setError(signInError.message);
        if (signInError.message.toLowerCase().includes("confirm")) {
          setPendingVerifyEmail(email.trim().toLowerCase());
        }
        return;
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to sign in."));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!isSupabaseConfigured) {
      setError(t("Desktop environment variables are not configured in desktop/.env."));
      return;
    }
    if (!isStrongPassword(password)) {
      setError(t(PASSWORD_REQUIREMENT));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("Passwords do not match."));
      return;
    }
    const normalized = email.trim().toLowerCase();
    setLoading(true);
    try {
      const res = await api.registerAccount({
        full_name: fullName.trim(),
        email: normalized,
        password,
      });
      if (res.verification_required) {
        setPendingVerifyEmail(normalized);
        setNotice(res.message || t("Verification email sent. Check your inbox."));
        return;
      }
      const supabase = getSupabaseClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to register."));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setError(t("Please enter your email address."));
      return;
    }
    setLoading(true);
    try {
      const res = await api.requestPasswordReset(normalized);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to send reset email."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!pendingVerifyEmail) return;
    setResending(true);
    setError(null);
    try {
      const res = await api.resendVerificationEmail(pendingVerifyEmail);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to resend verification email."));
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_0%,rgba(16,185,129,0.16),transparent_70%)]"
      />

      <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        <div role="group" aria-label={t("Select language")} className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1">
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

      {/* Standalone Desktop Auth Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="desktop-auth-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-2xl"
      >
        <div className="flex items-center gap-3 pb-4">
          <img
            src="/logo.png"
            alt="BizMate AI"
            width={40}
            height={40}
            className="rounded-xl shadow-xs"
          />
          <div>
            <h1 id="desktop-auth-title" className="text-lg font-bold text-foreground">
              {t("BizMate AI Desktop")}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t("Smart business record-keeping")}
            </p>
          </div>
        </div>

        {mode !== "forgot" ? (
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "login"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Sign in")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
                setNotice(null);
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "register"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Create account")}
            </button>
          </div>
        ) : (
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <KeyRound className="h-4 w-4 text-brand" />
              {t("Reset your password")}
            </span>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
              className="cursor-pointer text-xs font-medium text-brand hover:underline"
            >
              {t("Back to sign in")}
            </button>
          </div>
        )}

        {error ? (
          <div className="mb-4 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
            {error}
          </div>
        ) : null}

        {mode === "forgot" && backendDebug ? (
          <div className="mb-4 rounded-xl border border-chart-3/45 bg-chart-3/20 px-4 py-3 text-xs text-foreground">
            {t("Password reset email delivery is disabled while DEBUG=true. Configure Resend before using this flow.")}
          </div>
        ) : null}

        {notice ? (
          <div className="mb-4 rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs text-accent-foreground">
            {notice}
          </div>
        ) : null}

        {pendingVerifyEmail ? (
          <button
            type="button"
            disabled={resending}
            onClick={() => void handleResendVerification()}
            className="mb-4 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-input bg-card text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50"
          >
            <Mail className="h-4 w-4" />
            {resending ? t("Sending...") : t("Resend verification email")}
          </button>
        ) : null}

        <form
          onSubmit={(e) => {
            if (mode === "login") void handleLogin(e);
            else if (mode === "register") void handleRegister(e);
            else void handleForgot(e);
          }}
          className="space-y-4"
        >
          {mode === "register" ? (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground" htmlFor="deskFullName">
                {t("Full name")}
              </label>
              <input
                id="deskFullName"
                type="text"
                required
                placeholder="Kasun Perera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground" htmlFor="deskEmail">
              {t("Email")}
            </label>
            <input
              id="deskEmail"
              type="email"
              required
              placeholder="owner@lankamart.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
          </div>

          {mode !== "forgot" ? (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground" htmlFor="deskPass">
                {t("Password")}
              </label>
              <div className="relative">
                <input
                  id="deskPass"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : undefined}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-card px-3.5 pr-11 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
                />
                <button
                  type="button"
                  aria-label={t(showPassword ? "Hide password" : "Show password")}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === "register" ? (
                <p className="text-xs text-muted-foreground">{t(PASSWORD_REQUIREMENT)}</p>
              ) : null}
              {mode === "login" ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                      setNotice(null);
                    }}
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
              <label className="text-xs font-semibold text-foreground" htmlFor="deskConfirmPassword">
                {t("Password confirmation")}
              </label>
              <div className="relative">
                <input
                  id="deskConfirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-card px-3.5 pr-11 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
                />
                <button
                  type="button"
                  aria-label={t(showConfirmPassword ? "Hide password" : "Show password")}
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-1 inline-flex w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Please wait...")}
              </>
            ) : (
              <>
                {mode === "login"
                  ? t("Sign in")
                  : mode === "register"
                    ? t("Create account")
                    : t("Send reset link")}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
