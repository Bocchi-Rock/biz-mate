"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Download,
  LogIn,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { SiteFooter } from "@/components/shared/site-footer";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  const { copy, t } = useT();
  const [signedIn, setSignedIn] = React.useState<boolean | null>(() =>
    getSupabaseConfig().isConfigured ? null : false
  );

  React.useEffect(() => {
    if (!getSupabaseConfig().isConfigured) {
      return;
    }

    const supabase = createClient();
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedIn(Boolean(session));
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to read the landing page authentication session.", error);
          if (active) setSignedIn(false);
          return;
        }
        if (active) setSignedIn(Boolean(data.session));
      })
      .catch((error: unknown) => {
        console.error("Failed to read the landing page authentication session.", error);
        if (active) setSignedIn(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Navbar */}
      <header className="material sticky top-0 z-30 border-b border-border/80">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-nowrap items-center justify-between gap-1 px-2 py-2 sm:gap-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-3">
            <BizMateLogo size="sm" iconOnly className="md:hidden" />
            <BizMateLogo size="md" className="hidden md:flex" />
            <Badge variant="default" className="hidden md:inline-flex">
              {t("LKR Ready")}
            </Badge>
          </div>
          <div className="flex min-w-0 shrink items-center justify-end gap-1 sm:gap-2.5">
            <LanguageSwitcher
              compact
              className="shrink-0 [&_button]:px-1 sm:[&_button]:px-2.5"
            />
            <ThemeToggle compact className="size-8 rounded-lg md:size-10 md:rounded-xl" />
            <Link href="/downloads">
              <Button
                variant="ghost"
                size="sm"
                aria-label="Downloads"
                className="h-8 w-8 px-0 text-[11px] md:w-auto md:px-3 md:text-xs"
              >
                <Download className="size-4 md:mr-1.5" />
                <span className="hidden md:inline">Downloads</span>
              </Button>
            </Link>
            {signedIn === null ? null : signedIn ? (
              <Link href="/dashboard">
                <Button size="sm" className="h-8 px-2 text-[11px] md:px-3 md:text-xs">
                  {t("Dashboard")}
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={copy.landing.signIn}
                    className="h-8 w-8 px-0 text-[11px] md:w-auto md:px-3 md:text-xs"
                  >
                    <LogIn className="size-4 md:hidden" />
                    <span className="hidden md:inline">{copy.landing.signIn}</span>
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    aria-label={copy.landing.getStarted}
                    className="h-8 w-8 px-0 text-[11px] min-[380px]:w-auto min-[380px]:px-2 md:px-3 md:text-xs"
                  >
                    <UserPlus className="size-4 min-[380px]:hidden" />
                    <span className="hidden min-[380px]:inline">{copy.landing.getStarted}</span>
                    <ArrowRight className="hidden h-3.5 w-3.5 min-[380px]:block" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative overflow-hidden">
        {/* Vibrant Multi-Tone Hero Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(16,185,129,0.22),transparent_70%),radial-gradient(ellipse_45%_40%_at_85%_15%,rgba(14,165,233,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(16,185,129,0.24),transparent_70%),radial-gradient(ellipse_45%_40%_at_85%_15%,rgba(14,165,233,0.14),transparent_70%)]"
        />

        <div className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6 lg:py-20">
          {/* Hero Grid */}
          <section className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>{copy.landing.badge}</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                {copy.landing.heroStart}{" "}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-500 bg-clip-text text-transparent dark:from-emerald-400 dark:via-teal-300 dark:to-sky-400">
                  {copy.landing.heroHighlight}
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {copy.landing.heroDesc}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                {signedIn ? (
                  <Link href="/dashboard">
                    <Button
                      size="lg"
                      className="shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-emerald-600/30"
                    >
                      {t("Dashboard")}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : signedIn === false ? (
                  <>
                    <Link href="/register">
                      <Button
                        size="lg"
                        className="shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-emerald-600/30"
                      >
                        {copy.landing.ctaPrimary}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link href="/login">
                      <Button
                        variant="outline"
                        size="lg"
                        className="transition-all hover:-translate-y-0.5"
                      >
                        {copy.landing.ctaSecondary}
                      </Button>
                    </Link>
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("Accurate LKR totals")}
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("Multi-business switching")}
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {t("Human-confirmed ledger")}
                </span>
              </div>
            </div>

            {/* Product Preview Showcase */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
                <div className="flex items-center justify-between border-b border-border pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-semibold text-foreground">
                      {t("Lanka Mart · Live Overview")}
                    </span>
                  </div>
                  <Badge variant="default">LKR</Badge>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      {t("Sales")}
                    </p>
                    <p className="mt-1 text-sm font-bold tabular text-foreground">
                      148,500
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3">
                    <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                      {t("Expenses")}
                    </p>
                    <p className="mt-1 text-sm font-bold tabular text-foreground">
                      62,300
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-3">
                    <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                      {t("Operating")}
                    </p>
                    <p className="mt-1 text-sm font-bold tabular text-emerald-600 dark:text-emerald-400">
                      +86,200
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border bg-secondary/60 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      {t("AI Capture Proposal")}
                    </span>
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      {t("Ready to confirm")}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    &ldquo;{copy.capture.samplePrompts[1]}&rdquo;
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-2xs">
                    <span className="font-medium text-foreground">
                      {t("2 transactions extracted")}
                    </span>
                    {signedIn === null ? null : (
                      <Link
                        href={signedIn ? "/capture" : "/register"}
                        className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        {t("Try AI Capture →")}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Step Workflow */}
          <section className="space-y-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {copy.landing.howItWorks}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {copy.landing.howItWorksSub}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <Camera className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">{t("1. Snap or Type")}</CardTitle>
                  <CardDescription>
                    {t("Upload a supplier receipt photo/PDF or describe multiple sales and expenses in one sentence.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <MessageSquareText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t("Smart AI receipt & text extraction")}</span>
                </CardContent>
              </Card>

              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">{t("2. Review & Confirm")}</CardTitle>
                  <CardDescription>
                    {t("Edit amounts, categories, or dates before anything is saved to your books.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>{t("Zero unapproved AI writes")}</span>
                </CardContent>
              </Card>

              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                    <Bot className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">{t("3. Ask Business Brain")}</CardTitle>
                  <CardDescription>
                    {t("Track LKR sales, expenses, and operating results and ask questions backed by verified calculations.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>{t("Accurate real-time summaries")}</span>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Multi-Platform Downloads Strip */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                Web · Windows · Android
              </p>
              <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Use BizMate AI on desktop and mobile
              </h2>
              <p className="text-sm text-muted-foreground">
                Download the native desktop app or Android APK—synced with the same business ledger.
              </p>
            </div>
            <Link href="/downloads">
              <Button size="lg">
                <Download className="h-4 w-4" />
                Download apps
              </Button>
            </Link>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
