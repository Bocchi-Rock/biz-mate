import * as React from "react";
import { Camera, Check, FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AiTransactionProposal,
  type AppLanguage,
  type TransactionType,
} from "@bizmate/shared";
import { api, formatMoney } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";

interface EditableProposal {
  document_id: string | null;
  transaction_type: TransactionType | "";
  amount: string;
  description: string;
  category: string;
  transaction_date: string;
  clarification_question: string | null;
  duplicate_warning: string | null;
}

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MIME_TYPES_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

function toEditable(raw: AiTransactionProposal): EditableProposal {
  return {
    document_id: raw.document_id,
    transaction_type: raw.transaction_type ?? "",
    amount: raw.amount ?? "",
    description: raw.description ?? "",
    category: raw.category ?? "",
    transaction_date: raw.transaction_date ?? "",
    clarification_question: raw.clarification_question,
    duplicate_warning: raw.duplicate_warning,
  };
}

export function CaptureTab({
  businessId,
  currency,
  token,
  language,
  confirmLabel,
  confirmAllLabel,
  onGoDashboard,
  onGoTransactions,
}: {
  businessId: string;
  currency: string;
  token: string;
  language: AppLanguage;
  confirmLabel: string;
  confirmAllLabel: string;
  onGoDashboard: () => void;
  onGoTransactions: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
  const [mode, setMode] = React.useState<"receipt" | "text">("receipt");
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [textInput, setTextInput] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [queue, setQueue] = React.useState<EditableProposal[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const dragDepthRef = React.useRef(0);

  const proposal = queue[0] ?? null;

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleReceiptFile(file: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFile(null);
    setError(null);
    if (!file) return;

    const fileType =
      file.type.toLowerCase() ||
      MIME_TYPES_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] ||
      "";

    if (!ALLOWED_RECEIPT_MIME_TYPES.has(fileType)) {
      setError(t("Unsupported file format. Upload a PNG, JPG, WebP image or PDF receipt."));
      return;
    }
    if (file.size === 0) {
      setError(t("The selected file is empty."));
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setError(t("Receipt file exceeds the 5 MB limit."));
      return;
    }

    const receiptFile = file.type === fileType
      ? file
      : new File([file], file.name, {
          type: fileType,
          lastModified: file.lastModified,
        });
    setFile(receiptFile);
    setPreviewUrl(fileType.startsWith("image/") ? URL.createObjectURL(receiptFile) : null);
  }

  function handleDragEnter(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const dropped =
      e.dataTransfer.files[0] ??
      Array.from(e.dataTransfer.items)
        .find((item) => item.kind === "file")
        ?.getAsFile() ??
      null;
    handleReceiptFile(dropped);
  }

  function updateCurrent(next: EditableProposal) {
    setQueue((prev) => [next, ...prev.slice(1)]);
  }

  async function handleExtract() {
    setError(null);
    setNotice(null);
    if (mode === "receipt" && !file) {
      setError(t("Please select a receipt image or PDF first."));
      return;
    }
    if (mode === "text" && textInput.trim().length < 2) {
      setError(t("Please describe your transaction first."));
      return;
    }
    setProcessing(true);
    try {
      const extracted =
        mode === "receipt"
          ? await api.captureReceiptWithAi(businessId, token, file!)
          : await api.captureTextWithAi(businessId, token, textInput.trim(), language);
      const list = [extracted, ...(extracted.additional_proposals ?? [])].map(toEditable);
      setQueue(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("AI extraction failed."));
    } finally {
      setProcessing(false);
    }
  }

  function handleManualFallback() {
    setQueue([{
      document_id: null,
      transaction_type: "expense",
      amount: "",
      description: mode === "text" ? textInput.trim() : "",
      category: EXPENSE_CATEGORIES[0],
      transaction_date: new Date().toISOString().slice(0, 10),
      clarification_question: null,
      duplicate_warning: null,
    }]);
    setError(null);
    setNotice(null);
  }

  function validateProposal(item: EditableProposal): string | null {
    const numeric = Number(item.amount);
    if (!item.transaction_type) return t("Please choose whether this transaction is a Sale or an Expense.");
    if (!item.amount.trim() || !Number.isFinite(numeric) || numeric <= 0) return t("Please enter a valid positive amount.");
    if (!item.category) return t("Please select a transaction category.");
    if (!item.transaction_date) return t("Please select the transaction date.");
    if (!item.description.trim()) return t("Please enter a short description.");
    return null;
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!proposal) return;
    const validationError = validateProposal(proposal);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await api.confirmAiProposal(businessId, token, {
        transaction_type: proposal.transaction_type as TransactionType,
        amount: proposal.amount.trim(),
        description: proposal.description.trim(),
        category: proposal.category,
        transaction_date: proposal.transaction_date,
        document_id: proposal.document_id,
      });
      const remaining = queue.slice(1);
      setQueue(remaining);
      setNotice(
        t("Saved {type} of {amount} ({category}){receipt}.", {
          type: t(res.transaction.transaction_type === "sale" ? "Sale" : "Expense"),
          amount: formatMoney(res.transaction.amount, currency),
          category: t(res.transaction.category),
          receipt: res.linked_document_id ? t(" with linked receipt") : "",
        })
      );
      if (remaining.length === 0) {
        setTextInput("");
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to confirm proposal."));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAll() {
    if (queue.length === 0) return;
    const invalid = queue.find(validateProposal);
    if (invalid) {
      setError(validateProposal(invalid));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      let count = 0;
      for (const item of queue) {
        await api.confirmAiProposal(businessId, token, {
          transaction_type: item.transaction_type as TransactionType,
          amount: item.amount.trim(),
          description: item.description.trim(),
          category: item.category,
          transaction_date: item.transaction_date,
          document_id: item.document_id,
        });
        count += 1;
      }
      setQueue([]);
      setTextInput("");
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setNotice(t("Saved {count} confirmed transactions.", { count }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save all proposals."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDiscard() {
    if (!proposal) return;
    setError(null);
    if (proposal.document_id) {
      try {
        await api.discardUnconfirmedDocument(businessId, token, proposal.document_id);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("Unable to discard pending receipt."));
        return;
      }
    }
    setQueue((prev) => prev.slice(1));
    setNotice(t("Proposal discarded. No transaction was saved."));
  }

  const categories =
    proposal?.transaction_type === "sale"
      ? SALE_CATEGORIES
      : proposal?.transaction_type === "expense"
        ? EXPENSE_CATEGORIES
        : [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs text-accent-foreground">
        <span className="font-medium">{t("Review before saving:")}</span> {t("AI only proposes transactions.")}
        {t("Nothing is saved to your books until you review and click Confirm & Save.")}
      </div>
      {notice ? (
        <div className="space-y-2">
          <div className="rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs font-medium text-accent-foreground">
            {notice}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onGoDashboard} className="rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold">
              {t("View updated dashboard")}
            </button>
            <button type="button" onClick={onGoTransactions} className="rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold">
              {t("View in transactions")}
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <span>{error}</span>
          {!proposal ? (
            <button type="button" onClick={handleManualFallback} className="ml-3 underline">
              {t("Enter manually instead")}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Input */}
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setMode("receipt")}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold ${
                mode === "receipt" ? "bg-card text-brand shadow-2xs" : "text-muted-foreground"
              }`}
            >
              <Camera className="h-4 w-4" />
              {t("Receipt Photo / PDF")}
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold ${
                mode === "text" ? "bg-card text-brand shadow-2xs" : "text-muted-foreground"
              }`}
            >
              <FileText className="h-4 w-4" />
              {t("Plain Text")}
            </button>
          </div>

          {mode === "receipt" ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => handleReceiptFile(e.target.files?.[0] ?? null)}
              />
              {file ? (
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                  {previewUrl ? (
                    <div className="h-48 border-b border-border bg-secondary/30 p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt={t("Uploaded receipt preview")} className="h-full w-full rounded-lg object-contain" />
                    </div>
                  ) : (
                    <div className="flex h-32 items-center justify-center border-b border-border bg-secondary/30">
                      <FileText className="h-10 w-10 text-brand" />
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB · {t("Ready to analyze")}</p>
                    </div>
                    <button type="button" onClick={() => fileRef.current?.click()} className="cursor-pointer rounded-xl border border-input bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-secondary">
                      {t("Replace")}
                    </button>
                    <button
                      type="button"
                      aria-label={t("Remove receipt")}
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl);
                        setPreviewUrl(null);
                        setFile(null);
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                      className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-input bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragEnter={handleDragEnter}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "copy";
                  }}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                    isDragging
                      ? "border-brand bg-accent ring-2 ring-brand/30"
                      : "border-input bg-secondary/40"
                  }`}
                >
                  <Upload className="h-6 w-6 text-brand" />
                  <p className="text-sm font-medium text-foreground">{t("Drop receipt here or choose a file")}</p>
                  <p className="text-xs text-muted-foreground">{t("PNG, JPG, WebP, or PDF up to 5 MB")}</p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="cursor-pointer rounded-xl border border-input bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
                  >
                    {t("Choose file")}
                  </button>
                </div>
              )}
            </>
          ) : (
            <textarea
              rows={5}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={t("e.g., Sold groceries worth 12,500 rupees today and paid 2,000 for electricity")}
              className="w-full rounded-xl border border-input bg-card p-3.5 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
          )}

          <button
            type="button"
            disabled={processing || saving}
            onClick={() => void handleExtract()}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Analyzing with AI...")}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {t("Extract transaction proposal")}
              </>
            )}
          </button>
        </div>

        {/* Right: Review */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <h2 className="pb-3 text-base font-bold text-foreground">{t("Review & Confirm")}</h2>
          {!proposal ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {t("No active proposal. Upload a receipt or enter text on the left.")}
            </p>
          ) : (
            <form onSubmit={(e) => void handleConfirm(e)} className="space-y-3.5">
              {queue.length > 1 ? (
                <div className="rounded-xl border border-primary/30 bg-accent px-3.5 py-2 text-xs font-medium text-accent-foreground">
                  {t("{count} transactions detected — review and confirm below.", { count: queue.length })}
                </div>
              ) : null}
              {proposal.clarification_question ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs text-foreground">
                  {proposal.clarification_question}
                </div>
              ) : null}
              {proposal.duplicate_warning ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs text-foreground">
                  {proposal.duplicate_warning}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  required
                  value={proposal.transaction_type}
                  onChange={(e) => {
                    const nextType = e.target.value as TransactionType | "";
                    const list =
                      nextType === "sale"
                        ? SALE_CATEGORIES
                        : nextType === "expense"
                          ? EXPENSE_CATEGORIES
                          : [];
                    updateCurrent({
                      ...proposal,
                      transaction_type: nextType,
                      category: (list as readonly string[]).includes(proposal.category)
                        ? proposal.category
                        : (list[0] ?? ""),
                    });
                  }}
                  className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">{t("Select type...")}</option>
                  <option value="sale">{t("Sale")}</option>
                  <option value="expense">{t("Expense")}</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder={t("Amount ({currency})", { currency })}
                  value={proposal.amount}
                  onChange={(e) => updateCurrent({ ...proposal, amount: e.target.value })}
                  className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                />
                <select
                  required
                  value={proposal.category}
                  onChange={(e) => updateCurrent({ ...proposal, category: e.target.value })}
                  className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">{t("Select category...")}</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {t(c)}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={proposal.transaction_date}
                  onChange={(e) =>
                    updateCurrent({ ...proposal, transaction_date: e.target.value })
                  }
                  className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                />
              </div>

              <input
                type="text"
                required
                placeholder={t("Description")}
                value={proposal.description}
                onChange={(e) => updateCurrent({ ...proposal, description: e.target.value })}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {confirmLabel}
                </button>
                {queue.length > 1 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirmAll()}
                    className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-secondary px-3.5 text-xs font-semibold text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
                  >
                    {confirmAllLabel} ({queue.length})
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDiscard()}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  <X className="h-4 w-4" />
                  {t("Discard")}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
