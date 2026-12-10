import * as React from "react";
import { ArrowUpRight, Loader2, Receipt, TrendingUp, Wallet } from "lucide-react";
import type { AppLanguage, DashboardSummary } from "@bizmate/shared";
import { api, formatMoney } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";

export function DashboardTab({
  language,
  businessId,
  currency,
  token,
  onGoCapture,
}: {
  language: AppLanguage;
  businessId: string;
  currency: string;
  token: string;
  onGoCapture: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [todayIso] = React.useState(() =>
    new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10)
  );

  React.useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getDashboardSummary(businessId, token);
        if (active) setSummary(data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : t("Failed to load dashboard."));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [businessId, token]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-brand" />
        {t("Loading your financial overview...")}
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-destructive/35 bg-destructive/10 p-6 text-sm text-destructive">
        {error ?? t("Unable to load dashboard.")}
      </div>
    );
  }

  const monthIso = todayIso.slice(0, 7);
  const todayPoint = summary.daily_series.find((p) => p.date === todayIso);
  const monthPoint = summary.monthly_series.find((p) => p.month === monthIso);
  const isNeg = summary.operating_result.startsWith("-");
  const series = summary.daily_series.slice(-10);
  const maxSeriesValue = series.reduce((max, point) => {
    return Math.max(max, Number(point.sales), Number(point.expenses));
  }, 0);

  return (
    <div className="space-y-6">
      {/* Today & This Month Pulse */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("Today ({date})", { date: todayIso })}
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              +{formatMoney(todayPoint?.sales ?? "0.00", currency)} / -
              {formatMoney(todayPoint?.expenses ?? "0.00", currency)}
            </p>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            {formatMoney(todayPoint?.operating_result ?? "0.00", currency)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("This Month ({month})", { month: monthIso })}
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              +{formatMoney(monthPoint?.sales ?? "0.00", currency)} / -
              {formatMoney(monthPoint?.expenses ?? "0.00", currency)}
            </p>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            {formatMoney(monthPoint?.operating_result ?? "0.00", currency)}
          </span>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{t("Recorded Sales")}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {formatMoney(summary.total_sales, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t("Confirmed sales revenue")}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{t("Recorded Expenses")}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {formatMoney(summary.total_expenses, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t("Confirmed operating expenses")}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{t("Operating Result")}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-3 text-2xl font-bold tabular ${
              isNeg ? "text-destructive" : "text-brand"
            }`}
          >
            {formatMoney(summary.operating_result, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{summary.operating_result_note}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">{t("Transactions")}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {summary.transaction_count}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t("Confirmed business records")}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-bold text-foreground">{t("Sales & Expenses")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Based on your confirmed records (latest {count} active days).", { count: series.length })}
          </p>
        </div>
        {series.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("Record a sale or expense in Transactions to visualize daily activity.")}
          </p>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-primary" /> {t("Sales")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" /> {t("Expenses")}
              </span>
            </div>
            <div className="dashboard-chart-scroll overflow-x-auto pb-2">
              <div className="grid h-48 min-w-[34rem] grid-cols-10 items-end gap-3 border-b border-border pb-2">
                {series.map((point) => {
                const saleHeight =
                  maxSeriesValue > 0
                    ? Math.max((Number(point.sales) / maxSeriesValue) * 100, Number(point.sales) > 0 ? 6 : 0)
                    : 0;
                const expenseHeight =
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
                      <div className="w-3 rounded-t bg-primary" style={{ height: `${saleHeight}%` }} />
                      <div className="w-3 rounded-t bg-rose-500" style={{ height: `${expenseHeight}%` }} />
                    </div>
                    <span className="text-[11px] text-muted-foreground">{point.date.slice(5)}</span>
                  </div>
                );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Recent Transactions & Expense Breakdown */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <h2 className="text-base font-bold text-foreground">{t("Recent Transactions")}</h2>
            <button
              type="button"
              onClick={onGoCapture}
              className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              + {t("AI Capture")}
            </button>
          </div>
          {summary.recent_transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("No confirmed transactions yet. Use AI Capture to record your first sale or expense.")}
            </p>
          ) : (
            <div className="divide-y divide-border">
              {summary.recent_transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {tx.transaction_date} · {t(tx.category)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono font-semibold ${
                      tx.transaction_type === "sale" ? "text-brand" : "text-foreground"
                    }`}
                  >
                    {tx.transaction_type === "sale" ? "+" : "-"}
                    {formatMoney(tx.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="pb-3 text-base font-bold text-foreground">{t("Expense Breakdown")}</h2>
          {summary.expense_breakdown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("Confirmed expenses will appear here grouped by category.")}
            </p>
          ) : (
            <div className="space-y-3.5">
              {summary.expense_breakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
                    <span className="min-w-0 font-medium text-foreground">
                      {t(item.category)} ({item.count})
                    </span>
                    <span className="max-w-full break-words text-right font-mono text-muted-foreground">
                      {formatMoney(item.total, currency)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(Number(item.percentage), 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
