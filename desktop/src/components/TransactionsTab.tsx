import * as React from "react";
import { Download, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type Transaction,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "@/lib/api";

export function TransactionsTab({
  businessId,
  currency,
  token,
  exportLabel,
}: {
  businessId: string;
  currency: string;
  token: string;
  exportLabel: string;
}) {
  const [rows, setRows] = React.useState<Transaction[]>([]);
  const [docMap, setDocMap] = React.useState<Record<string, string>>({});
  const [typeFilter, setTypeFilter] = React.useState<TransactionType | "">("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showAdd, setShowAdd] = React.useState(false);

  const [txType, setTxType] = React.useState<TransactionType>("sale");
  const [amount, setAmount] = React.useState("");
  const [category, setCategory] = React.useState<string>(SALE_CATEGORIES[0]);
  const [txDate, setTxDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txs, docs] = await Promise.all([
        api.listTransactions(businessId, token, { transaction_type: typeFilter }),
        api.listDocuments(businessId, token).catch(() => []),
      ]);
      const map: Record<string, string> = {};
      for (const d of docs) {
        if (d.transaction_id) map[d.transaction_id] = d.id;
      }
      setRows(txs);
      setDocMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions.");
    } finally {
      setLoading(false);
    }
  }, [businessId, token, typeFilter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createTransaction(businessId, token, {
        transaction_type: txType,
        amount: amount.trim(),
        category,
        transaction_date: txDate,
        description: description.trim(),
      });
      setAmount("");
      setDescription("");
      setShowAdd(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteTransaction(id, token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete transaction.");
    }
  }

  async function handleViewReceipt(docId: string) {
    try {
      const res = await api.getDocumentSignedUrl(businessId, token, docId);
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open receipt.");
    }
  }

  function handleExportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const header = ["Date", "Type", "Category", "Description", "Amount", "Currency"].join(",");
    const body = rows.map((r) =>
      [
        esc(r.transaction_date),
        esc(r.transaction_type),
        esc(r.category),
        esc(r.description),
        esc(r.amount),
        esc(currency),
      ].join(",")
    );
    const blob = new Blob([[header, ...body].join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bizmate-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const categories = txType === "sale" ? SALE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((p) => !p)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add transaction
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exportLabel}
          </button>
        </div>

        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TransactionType | "")}
          className="h-9 rounded-xl border border-input bg-card px-3 text-xs text-foreground"
        >
          <option value="">All types</option>
          <option value="sale">Sales</option>
          <option value="expense">Expenses</option>
        </select>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      {showAdd ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2"
        >
          <select
            value={txType}
            onChange={(e) => {
              const next = e.target.value as TransactionType;
              setTxType(next);
              setCategory(next === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
            }}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="sale">Sale</option>
            <option value="expense">Expense</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder={`Amount (${currency})`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            required
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="h-10 rounded-xl border border-input bg-card px-3 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 cursor-pointer rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2"
          >
            {saving ? "Saving..." : "Save transaction"}
          </button>
        </form>
      ) : null}

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-brand" />
            Loading transactions...
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No transactions found.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {tx.transaction_date} · {tx.category} · {tx.transaction_type}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono font-semibold ${
                      tx.transaction_type === "sale" ? "text-brand" : "text-foreground"
                    }`}
                  >
                    {tx.transaction_type === "sale" ? "+" : "-"}
                    {formatMoney(tx.amount, currency)}
                  </span>
                  {docMap[tx.id] ? (
                    <button
                      type="button"
                      title="View receipt"
                      onClick={() => void handleViewReceipt(docMap[tx.id])}
                      className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <FileText className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => void handleDelete(tx.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
