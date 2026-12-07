import * as React from "react";
import {
  Check,
  Download,
  FileText,
  Filter,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AppLanguage,
  type Transaction,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";

interface FormState {
  transaction_type: TransactionType;
  amount: string;
  category: string;
  transaction_date: string;
  description: string;
}

export function TransactionsTab({
  businessId,
  currency,
  token,
  language,
  exportLabel,
}: {
  businessId: string;
  currency: string;
  token: string;
  language: AppLanguage;
  exportLabel: string;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const [today] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = React.useState<Transaction[]>([]);
  const [docMap, setDocMap] = React.useState<Record<string, string>>({});
  const [typeFilter, setTypeFilter] = React.useState<TransactionType | "">("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<FormState>({
    transaction_type: "sale",
    amount: "",
    category: SALE_CATEGORIES[0],
    transaction_date: today,
    description: "",
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [transactions, docs] = await Promise.all([
        api.listTransactions(businessId, token, {
          transaction_type: typeFilter,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        }),
        api.listDocuments(businessId, token).catch(() => []),
      ]);
      const map: Record<string, string> = {};
      for (const doc of docs) {
        if (doc.transaction_id) map[doc.transaction_id] = doc.id;
      }
      setRows(transactions);
      setDocMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [businessId, endDate, language, startDate, token, typeFilter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function openNewForm(type: TransactionType) {
    setEditingId(null);
    setForm({
      transaction_type: type,
      amount: "",
      category: type === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
      transaction_date: today,
      description: "",
    });
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  function openEditForm(transaction: Transaction) {
    setEditingId(transaction.id);
    setForm({
      transaction_type: transaction.transaction_type,
      amount: transaction.amount,
      category: transaction.category,
      transaction_date: transaction.transaction_date,
      description: transaction.description,
    });
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const payload = {
        transaction_type: form.transaction_type,
        amount: form.amount.trim(),
        category: form.category,
        transaction_date: form.transaction_date,
        description: form.description.trim(),
      };
      if (editingId) {
        await api.updateTransaction(editingId, token, payload);
        setSuccess(t("Transaction updated."));
      } else {
        await api.createTransaction(businessId, token, payload);
        setSuccess(t("Transaction saved."));
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to save transaction."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setSuccess(null);
    setDeletingId(id);
    try {
      await api.deleteTransaction(id, token);
      setSuccess(t("Transaction deleted."));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to delete transaction."));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleViewReceipt(docId: string) {
    try {
      const res = await api.getDocumentSignedUrl(businessId, token, docId);
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to open linked receipt."));
    }
  }

  function handleExportCsv() {
    const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const header = ["Date", "Type", "Category", "Description", "Amount", "Currency"]
      .map((label) => t(label))
      .join(",");
    const body = rows.map((row) =>
      [
        row.transaction_date,
        row.transaction_type,
        row.category,
        row.description,
        row.amount,
        currency,
      ].map(escapeCsv).join(",")
    );
    const blob = new Blob([[header, ...body].join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bizmate-transactions-${today}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const categories =
    form.transaction_type === "sale" ? SALE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewForm("sale")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> {t("Add Sale")}
          </button>
          <button
            type="button"
            onClick={() => openNewForm("expense")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> {t("Add Expense")}
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-input bg-card px-3.5 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> {exportLabel}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" /> {t("Filter:")}
          </span>
          <select
            aria-label={t("Filter by transaction type")}
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as TransactionType | "")}
            className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
          >
            <option value="">{t("All types")}</option>
            <option value="sale">{t("Sales")}</option>
            <option value="expense">{t("Expenses")}</option>
          </select>
          <input
            aria-label={t("Start date")}
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
          />
          <input
            aria-label={t("End date")}
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs"
          />
          {typeFilter || startDate || endDate ? (
            <button
              type="button"
              onClick={() => {
                setTypeFilter("");
                setStartDate("");
                setEndDate("");
              }}
              className="h-8 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:bg-secondary"
            >
              {t("Clear")}
            </button>
          ) : null}
        </div>
      </div>

      {success ? (
        <div className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs font-medium text-accent-foreground">
          {success}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
          <button type="button" onClick={() => void load()} className="ml-3 underline">{t("Retry")}</button>
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="text-base font-bold">{editingId ? t("Edit Transaction") : t("New Transaction")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("All amounts are recorded in {currency}.", { currency })}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1.5 text-xs font-semibold">
              {t("Type")}
              <select
                value={form.transaction_type}
                onChange={(event) => {
                  const nextType = event.target.value as TransactionType;
                  setForm({
                    ...form,
                    transaction_type: nextType,
                    category: nextType === "sale" ? SALE_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                  });
                }}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
              >
                <option value="sale">{t("Sale")}</option>
                <option value="expense">{t("Expense")}</option>
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-semibold">
              {t("Amount ({currency})", { currency })}
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold">
              {t("Category")}
              <select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
              >
                {categories.map((category) => <option key={category}>{t(category)}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-xs font-semibold">
              {t("Date")}
              <input
                type="date"
                required
                value={form.transaction_date}
                onChange={(event) => setForm({ ...form, transaction_date: event.target.value })}
                className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
              />
            </label>
          </div>
          <label className="block space-y-1.5 text-xs font-semibold">
            {t("Description")}
            <input
              required
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder={t("e.g., Morning retail grocery sales")}
              className="h-11 w-full rounded-xl border border-input bg-card px-4 text-sm font-normal"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {submitting ? t("Saving...") : editingId ? t("Update transaction") : t("Save transaction")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-input px-4 text-xs font-semibold"
            >
              <X className="h-4 w-4" /> {t("Cancel")}
            </button>
          </div>
        </form>
      ) : null}

      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-bold">{t("Ledger Records")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("{count} confirmed record{plural}", { count: rows.length, plural: rows.length === 1 ? "" : "s" })}
          </p>
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-brand" /> {t("Loading confirmed transactions...")}
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            {t("No matching transactions found. Add a sale or expense above, or clear active filters.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="px-5 py-3 font-medium">{t("Date")}</th>
                  <th className="px-3 py-3 font-medium">{t("Type")}</th>
                  <th className="px-3 py-3 font-medium">{t("Category")}</th>
                  <th className="px-3 py-3 font-medium">{t("Description")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("Amount")}</th>
                  <th className="px-5 py-3 text-right font-medium">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-muted/70">
                    <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{transaction.transaction_date}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${transaction.transaction_type === "sale" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                        {t(transaction.transaction_type === "sale" ? "Sale" : "Expense")}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-foreground/85">{t(transaction.category)}</td>
                    <td className="px-3 py-3 text-foreground">{transaction.description}</td>
                    <td className={`whitespace-nowrap px-3 py-3 text-right font-mono font-medium ${transaction.transaction_type === "sale" ? "text-brand" : "text-foreground"}`}>
                      {transaction.transaction_type === "sale" ? "+" : "-"}{formatMoney(transaction.amount, currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {docMap[transaction.id] ? (
                          <button
                            type="button"
                            aria-label={t("View linked receipt")}
                            onClick={() => void handleViewReceipt(docMap[transaction.id])}
                            className="rounded-lg p-2 text-brand hover:bg-secondary"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          aria-label={t("Edit transaction")}
                          onClick={() => openEditForm(transaction)}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t("Delete transaction")}
                          disabled={deletingId === transaction.id}
                          onClick={() => void handleDelete(transaction.id)}
                          className="rounded-lg p-2 text-destructive hover:bg-destructive/10 disabled:opacity-50"
                        >
                          {deletingId === transaction.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
