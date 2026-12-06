import * as React from "react";
import { ArrowUpRight, Loader2, Receipt, TrendingUp, Wallet } from "lucide-react";
import type { DashboardSummary } from "@bizmate/shared";
import { api, formatMoney } from "@/lib/api";

export function DashboardTab({
  businessId,
  currency,
  token,
  onGoCapture,
}: {
  businessId: string;
  currency: string;
  token: string;
  onGoCapture: () => void;
}) {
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
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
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
        Loading your financial overview...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-destructive/35 bg-destructive/10 p-6 text-sm text-destructive">
        {error ?? "Unable to load dashboard."}
      </div>
    );
  }

  const monthIso = todayIso.slice(0, 7);
  const todayPoint = summary.daily_series.find((p) => p.date === todayIso);
  const monthPoint = summary.monthly_series.find((p) => p.month === monthIso);
  const isNeg = summary.operating_result.startsWith("-");

  return (
    <div className="space-y-6">
      {/* Today & This Month Pulse */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-2xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Today ({todayIso})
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
              This Month ({monthIso})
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
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Recorded Sales</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {formatMoney(summary.total_sales, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Recorded Expenses</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {formatMoney(summary.total_expenses, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Operating Result</span>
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
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Transactions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular text-foreground">
            {summary.transaction_count}
          </p>
        </div>
      </div>

      {/* Recent Transactions & Expense Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold text-foreground">Recent Transactions</h2>
            <button
              type="button"
              onClick={onGoCapture}
              className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              + AI Capture
            </button>
          </div>
          {summary.recent_transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No confirmed transactions yet. Use AI Capture to record your first sale or expense.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {summary.recent_transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {tx.transaction_date} · {tx.category}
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

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="pb-3 text-base font-bold text-foreground">Expense Breakdown</h2>
          {summary.expense_breakdown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Confirmed expenses will appear here grouped by category.
            </p>
          ) : (
            <div className="space-y-3.5">
              {summary.expense_breakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {item.category} ({item.count})
                    </span>
                    <span className="font-mono text-muted-foreground">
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
