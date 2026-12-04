"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { resendVerificationEmail } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

function LoginForm() {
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
    isVerified ? "Email verified! Sign in to continue." : null
  );
  const [showResend, setShowResend] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setShowResend(false);

    if (!isConfigured) {
      setError("Supabase environment variables are not configured in frontend/.env.local.");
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
      setError(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    const cleaned = email.trim().toLowerCase();
    if (!cleaned) {
      setError("Enter your email address first to resend the verification email.");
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
      setError(err instanceof Error ? err.message : "Unable to resend verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2 pb-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
            B
          </span>
          <span className="font-semibold">BizMate AI</span>
        </div>
        <CardTitle className="text-xl">Sign in to your business</CardTitle>
        <CardDescription>
          Enter your email and password to access your ledger and AI tools.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isConfigured ? (
          <Alert variant="warning">
            Supabase credentials are not configured yet. Add{" "}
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
                Sending verification email...
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" />
                Resend verification email
              </>
            )}
          </Button>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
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
            <Label htmlFor="password">Password</Label>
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
                Signing in...
              </>
            ) : (
              <>
                Sign in
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-sm text-neutral-600">
          New to BizMate AI?{" "}
          <Link href="/register" className="font-medium text-emerald-700 hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <React.Suspense fallback={<div className="text-sm text-neutral-500">Loading...</div>}>
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
