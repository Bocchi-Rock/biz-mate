"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Receipt,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatMoney, getDashboardSummary } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { DashboardSummary } from "@/types/database";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/state-feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { motion } from "motion/react";
import { UI_MOTION } from "@bizmate/shared";

export function DashboardClient({
  businessId,
  currency,
}: {
  businessId: string;
  currency: string;
}) {
  const { copy, t, language } = useT();
  const [todayIso] = React.useState(() =>
    new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadSummary = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error(t("Your session expired. Please sign in again."));
      }

      const data = await getDashboardSummary(businessId, session.access_token);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Failed to load dashboard metrics.")
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, t]);

  React.useEffect(() => {
    let active = true;

    async function fetchInitial() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          throw new Error(t("Your session expired. Please sign in again."));
        }

        const data = await getDashboardSummary(businessId, session.access_token);
        if (active) {
          setSummary(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : t("Failed to load dashboard metrics.")
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void fetchInitial();
    return () => {
      active = false;
    };
  }, [businessId, language, t]);

  if (loading) {
    return <LoadingState message={t("Loading your financial overview...")} />;
  }

  if (error || !summary) {
    return (
      <ErrorState
        title={t("Unable to load dashboard summary")}
        message={error ?? t("Unknown error")}
        onRetry={() => void loadSummary()}
      />
    );
  }

  const series = summary.daily_series.slice(-10);
  const maxSeriesValue = series.reduce((max, pt) => {
    const s = Number(pt.sales);
    const e = Number(pt.expenses);
    return Math.max(max, s, e);
  }, 0);

  const isNegativeOperatingResult = summary.operating_result.startsWith("-");
  const monthIso = todayIso.slice(0, 7);
  const todayPoint = summary.daily_series.find((p) => p.date === todayIso);
  const monthPoint = summary.monthly_series.find((p) => p.month === monthIso);

  return (
    <motion.div
      initial={{ opacity: 0, y: UI_MOTION.entranceOffsetPx }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: UI_MOTION.entranceDurationMs / 1000, ease: "easeOut" }}
      className="space-y-6"
    >
      {/* Today & This Month Quick Pulse */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {copy.dashboard.todayPulse} ({todayIso})
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              +{formatMoney(todayPoint?.sales ?? "0.00", currency)} / -
              {formatMoney(todayPoint?.expenses ?? "0.00", currency)}
            </p>
          </div>
          <Badge variant="default">
            {formatMoney(todayPoint?.operating_result ?? "0.00", currency)}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {copy.dashboard.monthPulse} ({monthIso})
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              +{formatMoney(monthPoint?.sales ?? "0.00", currency)} / -
              {formatMoney(monthPoint?.expenses ?? "0.00", currency)}
            </p>
          </div>
          <Badge variant="neutral">
            {formatMoney(monthPoint?.operating_result ?? "0.00", currency)}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {copy.dashboard.recordedSales}
            </CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {formatMoney(summary.total_sales, currency)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Confirmed sales revenue")}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("Recorded Expenses")}
            </CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <Wallet className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {formatMoney(summary.total_expenses, currency)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Confirmed operating expenses")}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("Operating Result")}
            </CardTitle>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                isNegativeOperatingResult
                  ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                  : "bg-sky-500/12 text-sky-600 dark:text-sky-400"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p
              className={`text-2xl font-bold ${
                isNegativeOperatingResult ? "text-destructive" : "text-brand"
              }`}
            >
              {formatMoney(summary.operating_result, currency)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.operating_result_note}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("Transactions")}
            </CardTitle>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Receipt className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {summary.transaction_count}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Confirmed business records")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sales & Expenses Chart */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>{copy.dashboard.dailyChartTitle}</CardTitle>
          <CardDescription>
            {t("Based on your confirmed records (latest {count} active days).", { count: series.length })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {series.length === 0 ? (
            <EmptyState
              title={t("No chart data yet")}
              description={t("Record a sale or expense in Transactions to visualize daily sales and expenses.")}
              action={
                <Link href="/transactions">
                  <Button size="sm">{t("Add transaction")}</Button>
                </Link>
              }
            />
          ) : (
            <div className="min-w-0 space-y-4">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
                  {t("Sales")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-chart-5" />
                  {t("Expenses")}
                </span>
              </div>
              <div className="dashboard-chart-scroll overflow-x-auto pb-2">
                <div className="grid h-48 min-w-[34rem] grid-cols-10 items-end gap-3 border-b border-border pb-2 pt-4">
                  {series.map((point) => {
                  const saleHeight =
                    maxSeriesValue > 0
                      ? Math.max((Number(point.sales) / maxSeriesValue) * 100, Number(point.sales) > 0 ? 6 : 0)
                      : 0;
                  const expHeight =
                    maxSeriesValue > 0
                      ? Math.max((Number(point.expenses) / maxSeriesValue) * 100, Number(point.expenses) > 0 ? 6 : 0)
                      : 0;
                  return (
                    <div
                      key={point.date}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                      title={t("{date} — Sales: {sales}, Expenses: {expenses}", {
                        date: point.date,
                        sales: formatMoney(point.sales, currency),
                        expenses: formatMoney(point.expenses, currency),
                      })}
                    >
                      <div className="flex h-36 w-full items-end justify-center gap-1">
                        <div
                          className="w-3 rounded-t bg-primary transition-all"
                          style={{ height: `${saleHeight}%` }}
                        />
                        <div
                          className="w-3 rounded-t bg-chart-5 transition-all"
                          style={{ height: `${expHeight}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {point.date.slice(5)}
                      </span>
                    </div>
                  );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t("Recent Transactions")}</CardTitle>
              <CardDescription>
                {t("Latest confirmed sales and expenses.")}
              </CardDescription>
            </div>
            <Link href="/transactions">
              <Button variant="outline" size="sm">
                {t("View all")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {summary.recent_transactions.length === 0 ? (
              <EmptyState
                title={t("No transactions recorded yet")}
                description={t("Add a transaction manually or use Universal AI Capture.")}
                action={
                  <Link href="/capture">
                    <Button size="sm">
                      <Sparkles className="h-4 w-4" />
                      {t("Open AI Capture")}
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border">
                {summary.recent_transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {tx.description}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{tx.transaction_date}</span>
                        <span>·</span>
                        <span>{t(tx.category)}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono font-medium ${
                          tx.transaction_type === "sale"
                            ? "text-brand"
                            : "text-foreground"
                        }`}
                      >
                        {tx.transaction_type === "sale" ? "+" : "-"}
                        {formatMoney(tx.amount, currency)}
                      </p>
                      <Badge
                        variant={
                          tx.transaction_type === "sale" ? "default" : "neutral"
                        }
                        className="mt-1"
                      >
                        {t(tx.transaction_type === "sale" ? "Sale" : "Expense")}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{t("Expense Breakdown")}</CardTitle>
            <CardDescription>
              {t("Category share based on confirmed expense records.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {summary.expense_breakdown.length === 0 ? (
              <EmptyState
                title={t("No expense data to chart")}
                description={t("Confirmed expenses will be grouped here by category.")}
              />
            ) : (
              <div className="space-y-4">
                {summary.expense_breakdown.map((item) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                      <span className="min-w-0 font-medium text-foreground">
                        {t(item.category)}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({item.count})
                        </span>
                      </span>
                      <span className="max-w-full break-words text-right font-mono text-foreground/85">
                        {formatMoney(item.total, currency)} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.min(Number(item.percentage), 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
