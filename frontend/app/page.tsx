import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { BizMateLogo } from "@/components/shared/bizmate-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { BackendHealthBadge } from "@/components/shared/backend-health-badge";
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
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Navbar */}
      <header className="material sticky top-0 z-30 border-b border-border/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BizMateLogo size="md" />
            <Badge variant="default" className="hidden sm:inline-flex">
              LKR Ready
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">
                Get started
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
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
                <span>AI Bookkeeping for Sri Lankan SMEs</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Turn receipts &amp; daily notes into{" "}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-500 bg-clip-text text-transparent dark:from-emerald-400 dark:via-teal-300 dark:to-sky-400">
                  verified business books.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Snap a supplier bill or type a quick note in plain English. BizMate AI turns it
                into an editable proposal—so nothing hits your ledger until you confirm.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link href="/register">
                  <Button
                    size="lg"
                    className="shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-emerald-600/30"
                  >
                    Start free for your business
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="lg"
                    className="transition-all hover:-translate-y-0.5"
                  >
                    Sign in to dashboard
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Exact Decimal LKR math
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Multi-business switching
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Human-confirmed ledger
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
                      Lanka Mart · Live Overview
                    </span>
                  </div>
                  <Badge variant="default">LKR</Badge>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      Sales
                    </p>
                    <p className="mt-1 text-sm font-bold tabular text-foreground">
                      148,500
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3">
                    <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                      Expenses
                    </p>
                    <p className="mt-1 text-sm font-bold tabular text-foreground">
                      62,300
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-500/20 bg-sky-500/10 p-3">
                    <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                      Operating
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
                      AI Capture Proposal
                    </span>
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      Ready to confirm
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    &ldquo;Sold groceries worth 12,500 rupees today and paid 2,000 for electricity&rdquo;
                  </p>
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-2xs">
                    <span className="font-medium text-foreground">
                      2 transactions extracted
                    </span>
                    <Link
                      href="/register"
                      className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      Try AI Capture →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <BackendHealthBadge />

          {/* 3-Step Workflow */}
          <section className="space-y-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                How BizMate AI works
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                From daily receipts to verified financial clarity in three steps.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                    <Camera className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">1. Snap or Type</CardTitle>
                  <CardDescription>
                    Upload a supplier receipt photo/PDF or describe multiple sales and expenses in
                    one sentence.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <MessageSquareText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Powered by Gemini structured extraction</span>
                </CardContent>
              </Card>

              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">2. Review &amp; Confirm</CardTitle>
                  <CardDescription>
                    Edit amounts, categories, or dates before anything is saved to your PostgreSQL
                    ledger.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>Zero unapproved AI writes</span>
                </CardContent>
              </Card>

              <Card className="transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-lg">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                    <Bot className="h-5 w-5" />
                  </div>
                  <CardTitle className="pt-2">3. Ask Business Brain</CardTitle>
                  <CardDescription>
                    Track LKR sales, expenses, and operating results and ask questions backed by
                    verified calculations.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Decimal-exact financial summaries</span>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Bottom CTA Banner */}
          <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-emerald-600/10 via-teal-500/10 to-sky-500/10 p-8 text-center sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Ready to organize your business finances?
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              Set up your shop in under a minute, switch between multiple businesses anytime, and
              let AI handle the data entry.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/register">
                <Button size="lg" className="shadow-lg shadow-emerald-600/20">
                  Create free account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  Sign in
                </Button>
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
