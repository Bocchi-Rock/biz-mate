"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  Check,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  captureReceiptWithAi,
  captureTextWithAi,
  confirmAiProposal,
  discardUnconfirmedDocument,
  formatMoney,
} from "@/lib/api";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
  type AiTransactionProposal,
  type TransactionType,
} from "@/types/database";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SuccessBanner } from "@/components/shared/state-feedback";

interface EditableProposal {
  source: "receipt" | "text";
  document_id: string | null;
  document_type: string | null;
  merchant_name: string | null;
  is_readable: boolean;
  transaction_type: TransactionType | "";
  amount: string;
  tax_amount: string | null;
  currency: string;
  description: string;
  category: string;
  transaction_date: string;
  items: AiTransactionProposal["items"];
  missing_fields: string[];
  needs_clarification: boolean;
  clarification_question: string | null;
  duplicate_warning: string | null;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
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

function toEditableProposal(
  raw: AiTransactionProposal,
  fallbackCurrency: string
): EditableProposal {
  return {
    source: raw.source,
    document_id: raw.document_id,
    document_type: raw.document_type,
    merchant_name: raw.merchant_name,
    is_readable: raw.is_readable,
    transaction_type: raw.transaction_type ?? "",
    amount: raw.amount ?? "",
    tax_amount: raw.tax_amount,
    currency: raw.currency || fallbackCurrency,
    description: raw.description ?? "",
    category: raw.category ?? "",
    transaction_date: raw.transaction_date ?? "",
    items: raw.items ?? [],
    missing_fields: raw.missing_fields ?? [],
    needs_clarification: raw.needs_clarification,
    clarification_question: raw.clarification_question,
    duplicate_warning: raw.duplicate_warning,
  };
}

export function UniversalAiCapture({
  businessId,
  currency = "LKR",
}: {
  businessId: string;
  currency?: string;
}) {
  const { language, copy, t } = useT();
  const [mode, setMode] = React.useState<"receipt" | "text">("receipt");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [textInput, setTextInput] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [pendingProposals, setPendingProposals] = React.useState<EditableProposal[]>([]);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const dragDepthRef = React.useRef(0);

  const proposal = pendingProposals[0] ?? null;

  function setProposal(
    next:
      | EditableProposal
      | null
      | ((prev: EditableProposal | null) => EditableProposal | null)
  ) {
    setPendingProposals((prevList) => {
      const current = prevList[0] ?? null;
      const resolved = typeof next === "function" ? next(current) : next;
      if (resolved === null) {
        return prevList.slice(1);
      }
      if (prevList.length === 0) {
        return [resolved];
      }
      return [resolved, ...prevList.slice(1)];
    });
  }

  React.useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  async function getAccessToken(): Promise<string> {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error(t("Your session expired. Please sign in again."));
    }
    return session.access_token;
  }

  function handleReceiptFile(file: File | null) {
    setError(null);
    setSavedNotice(null);
    if (!file) return;

    const fileType =
      file.type.toLowerCase() ||
      MIME_TYPES_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] ||
      "";

    if (!ALLOWED_MIME_TYPES.has(fileType)) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError(
        t("Unsupported file format. Upload a PNG, JPG, WebP image or PDF receipt.")
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError(t("The selected file is empty."));
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError(t("Receipt file exceeds the 5 MB limit."));
      return;
    }

    const receiptFile =
      file.type === fileType
        ? file
        : new File([file], file.name, {
            type: fileType,
            lastModified: file.lastModified,
          });

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(receiptFile);
    setPreviewUrl(
      fileType.startsWith("image/") ? URL.createObjectURL(receiptFile) : null
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    handleReceiptFile(e.target.files?.[0] ?? null);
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
    const file =
      e.dataTransfer.files[0] ??
      Array.from(e.dataTransfer.items)
        .find((item) => item.kind === "file")
        ?.getAsFile() ??
      null;
    handleReceiptFile(file);
  }

  async function handleExtract() {
    setError(null);
    setSavedNotice(null);

    if (mode === "receipt" && !selectedFile) {
      setError(t("Please select a receipt image or PDF first."));
      return;
    }
    if (mode === "text" && textInput.trim().length < 2) {
      setError(t("Please enter a transaction description first."));
      return;
    }

    setProcessing(true);
    try {
      const token = await getAccessToken();

      // If replacing a previous unconfirmed receipt proposal, discard it cleanly
      if (proposal?.document_id) {
        await discardUnconfirmedDocument(
          businessId,
          token,
          proposal.document_id
        ).catch(() => undefined);
      }

      const extracted =
        mode === "receipt"
          ? await captureReceiptWithAi(businessId, token, selectedFile!)
          : await captureTextWithAi(businessId, token, textInput.trim(), language);

      const allProposals = [
        extracted,
        ...(extracted.additional_proposals ?? []),
      ].map((item) => toEditableProposal(item, currency));
      setPendingProposals(allProposals);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("AI extraction failed. Please retry or enter the transaction manually.")
      );
    } finally {
      setProcessing(false);
    }
  }

  function handleManualFallback() {
    setError(null);
    setSavedNotice(null);
    setProposal({
      source: mode,
      document_id: proposal?.document_id ?? null,
      document_type: mode === "receipt" ? "receipt" : null,
      merchant_name: null,
      is_readable: true,
      transaction_type: "expense",
      amount: "",
      tax_amount: null,
      currency,
      description: mode === "text" ? textInput.trim() : "",
      category: EXPENSE_CATEGORIES[0],
      transaction_date: new Date().toISOString().slice(0, 10),
      items: [],
      missing_fields: [],
      needs_clarification: false,
      clarification_question: null,
      duplicate_warning: null,
    });
  }

  async function handleConfirmProposal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!proposal) return;

    if (!proposal.transaction_type) {
      setError(t("Please choose whether this transaction is a Sale or an Expense."));
      return;
    }

    const numeric = Number(proposal.amount);
    if (!proposal.amount.trim() || Number.isNaN(numeric) || numeric <= 0) {
      setError(t("Please enter a valid positive amount before confirming."));
      return;
    }

    if (!proposal.category) {
      setError(t("Please select a transaction category."));
      return;
    }

    if (!proposal.transaction_date) {
      setError(t("Please select the transaction date."));
      return;
    }

    if (!proposal.description.trim()) {
      setError(t("Please enter a short description."));
      return;
    }

    setSaving(true);
    try {
      const token = await getAccessToken();
      const result = await confirmAiProposal(businessId, token, {
        transaction_type: proposal.transaction_type,
        amount: proposal.amount.trim(),
        description: proposal.description.trim(),
        category: proposal.category,
        transaction_date: proposal.transaction_date,
        document_id: proposal.document_id,
      });

      const remainingCount = Math.max(pendingProposals.length - 1, 0);
      setSavedNotice(
        `${t("Saved {type} of {amount} ({category}){receipt}.", {
          type: t(result.transaction.transaction_type === "sale" ? "Sale" : "Expense"),
          amount: formatMoney(result.transaction.amount, currency),
          category: t(result.transaction.category),
          receipt: result.linked_document_id ? t(" with linked receipt") : "",
        })}${
          remainingCount > 0
            ? ` ${t("{count} more proposals ready to review.", { count: remainingCount })}`
            : ""
        }`
      );
      setProposal(null);
      if (remainingCount === 0) {
        setTextInput("");
        setSelectedFile(null);
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
          setPreviewUrl(null);
        }
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Failed to save confirmed transaction.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAll() {
    if (pendingProposals.length === 0) return;
    setError(null);
    for (const item of pendingProposals) {
      const numeric = Number(item.amount);
      if (
        !item.transaction_type ||
        !item.amount.trim() ||
        Number.isNaN(numeric) ||
        numeric <= 0 ||
        !item.category ||
        !item.transaction_date ||
        !item.description.trim()
      ) {
        setError(
          t("Please fill in all required fields on each proposal before confirming all.")
        );
        return;
      }
    }

    setSaving(true);
    try {
      const token = await getAccessToken();
      let savedCount = 0;
      for (const item of pendingProposals) {
        if (!item.transaction_type) continue;
        await confirmAiProposal(businessId, token, {
          transaction_type: item.transaction_type,
          amount: item.amount.trim(),
          description: item.description.trim(),
          category: item.category,
          transaction_date: item.transaction_date,
          document_id: item.document_id,
        });
        savedCount += 1;
      }
      setSavedNotice(t("Saved {count} confirmed transactions to your ledger.", { count: savedCount }));
      setPendingProposals([]);
      setTextInput("");
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Failed to save all transactions.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelProposal() {
    setError(null);
    const docId = proposal?.document_id;
    setProposal(null);

    if (docId) {
      try {
        const token = await getAccessToken();
        await discardUnconfirmedDocument(businessId, token, docId);
      } catch {
        // Non-blocking cleanup
      }
    }

    setSavedNotice(t("Proposal discarded. No transaction was saved."));
  }

  const categories =
    proposal?.transaction_type === "sale"
      ? SALE_CATEGORIES
      : proposal?.transaction_type === "expense"
        ? EXPENSE_CATEGORIES
        : [];

  const isMissing = (field: string) =>
    proposal?.missing_fields.includes(field) ?? false;

  return (
    <div className="space-y-6">
      <Alert variant="default">
        <span className="font-medium">{t("Review before saving:")}</span>{" "}
        {t("AI only proposes transactions. Nothing is saved to your books until you review and click Confirm & Save.")}
      </Alert>

      {savedNotice ? (
        <div className="space-y-2">
          <SuccessBanner message={savedNotice} />
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                {t("View updated dashboard")}
              </Button>
            </Link>
            <Link href="/transactions">
              <Button variant="outline" size="sm">
                {t("View in transactions")}
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      {error ? (
        <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          {!proposal ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleManualFallback}
            >
              {t("Enter manually instead")}
            </Button>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Input Capture */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t("1. Capture Input")}</CardTitle>
              <Badge variant="default">{t("Smart AI")}</Badge>
            </div>
            <CardDescription>
              {t("Upload a receipt photo or describe your sale or expense in plain language.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("receipt");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === "receipt"
                    ? "bg-card text-brand shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Camera className="h-4 w-4" />
                {copy.capture.receiptTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("text");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === "text"
                    ? "bg-card text-brand shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="h-4 w-4" />
                {copy.capture.textTab}
              </button>
            </div>

            {mode === "receipt" ? (
              <div className="space-y-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {selectedFile ? (
                  <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                    {previewUrl ? (
                      <div className="h-48 border-b border-border bg-muted/40 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewUrl}
                          alt={t("Uploaded receipt preview")}
                          className="h-full w-full rounded-lg object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-32 items-center justify-center border-b border-border bg-muted/40">
                        <FileText className="h-10 w-10 text-brand" />
                      </div>
                    )}
                    <div className="flex items-center gap-3 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{selectedFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB · {t("Ready to analyze")}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {t("Replace")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("Remove receipt")}
                        onClick={() => {
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(null);
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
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
                    className={`flex min-h-44 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                      isDragging
                        ? "border-brand bg-accent ring-2 ring-brand/30"
                        : "border-input bg-muted/50"
                    }`}
                  >
                    <Upload className="h-6 w-6 text-brand" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        {t("Drop receipt here or choose a file")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("PNG, JPG, WebP, or PDF up to 5 MB (stored privately)")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {t("Choose receipt file")}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <Label htmlFor="nlTransaction">{t("Describe your transaction")}</Label>
                <textarea
                  id="nlTransaction"
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={t("e.g., I sold groceries worth 12,500 rupees today.")}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex flex-wrap gap-1.5">
                  {copy.capture.samplePrompts.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setTextInput(sample)}
                      className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-brand cursor-pointer"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              onClick={() => void handleExtract()}
              disabled={processing || saving}
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {copy.capture.extracting}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {copy.capture.extractBtn}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Right: Editable Proposal */}
        <Card>
          <CardHeader>
            <CardTitle>{t("2. Review & Confirm Proposal")}</CardTitle>
            <CardDescription>
              {t("Verify extracted values, fill any highlighted fields, and confirm to save.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {processing ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-brand" />
                <p className="text-sm text-muted-foreground">
                  {t("AI is analyzing your {source}...", { source: t(mode === "receipt" ? "receipt" : "message") })}
                </p>
              </div>
            ) : !proposal ? (
              <div className="rounded-xl border border-dashed border-input bg-muted/50 p-8 text-center">
                <p className="text-sm font-medium text-foreground/85">
                  {t("No active proposal yet")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Upload a receipt or enter text on the left to extract an editable proposal.")}
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleConfirmProposal(e)}
                className="space-y-4"
              >
                {pendingProposals.length > 1 ? (
                  <Alert variant="success">
                    {t("{count} transactions detected — review and confirm each proposal one by one below.", { count: pendingProposals.length })}
                  </Alert>
                ) : null}

                {proposal.duplicate_warning ? (
                  <Alert variant="warning" className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>{proposal.duplicate_warning}</span>
                  </Alert>
                ) : null}

                {proposal.clarification_question ? (
                  <Alert
                    variant={proposal.is_readable ? "warning" : "destructive"}
                  >
                    {proposal.clarification_question}
                  </Alert>
                ) : null}

                {(proposal.merchant_name ||
                  proposal.tax_amount ||
                  proposal.document_id) ? (
                  <div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground space-y-1">
                    {proposal.merchant_name ? (
                      <p>
                        <strong>{t("Merchant:")}</strong> {proposal.merchant_name}
                      </p>
                    ) : null}
                    {proposal.tax_amount ? (
                      <p>
                        <strong>{t("Extracted Tax:")}</strong>{" "}
                        {formatMoney(proposal.tax_amount, proposal.currency)}
                      </p>
                    ) : null}
                    {proposal.document_id ? (
                      <p className="text-brand">
                        {t("Receipt uploaded privately and ready to link upon confirmation.")}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {proposal.items.length > 0 ? (
                  <div className="rounded-lg border border-border p-3 text-xs">
                    <p className="mb-1.5 font-medium text-foreground/85">
                      {t("Detected Receipt Items")}
                    </p>
                    <ul className="space-y-1 text-muted-foreground">
                      {proposal.items.slice(0, 6).map((item, idx) => (
                        <li key={`${item.name}-${idx}`} className="flex justify-between gap-2">
                          <span>
                            {item.name}
                            {item.quantity ? ` (${item.quantity})` : ""}
                          </span>
                          {item.amount ? (
                            <span className="font-mono">{item.amount}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="proposalType">{t("Type *")}</Label>
                    <select
                      id="proposalType"
                      required
                      value={proposal.transaction_type}
                      onChange={(e) => {
                        const nextType = e.target.value as TransactionType | "";
                        setProposal({
                          ...proposal,
                          transaction_type: nextType,
                          category:
                            nextType === "sale"
                              ? SALE_CATEGORIES[0]
                              : nextType === "expense"
                                ? EXPENSE_CATEGORIES[0]
                                : "",
                        });
                      }}
                      className={`flex h-11 w-full rounded-xl border px-4 py-2 text-sm outline-none transition-[border-color,box-shadow] duration-300 ease-organic focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 ${
                        isMissing("transaction_type") || !proposal.transaction_type
                          ? "border-chart-3 bg-chart-3/40"
                          : "border-input bg-card"
                      }`}
                    >
                      <option value="">{t("Select type...")}</option>
                      <option value="sale">{t("Sale")}</option>
                      <option value="expense">{t("Expense")}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="proposalAmount">
                      {t("Amount ({currency}) *", { currency: proposal.currency })}
                    </Label>
                    <Input
                      id="proposalAmount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder={t("Enter exact amount")}
                      value={proposal.amount}
                      onChange={(e) =>
                        setProposal({ ...proposal, amount: e.target.value })
                      }
                      className={
                        isMissing("amount") || !proposal.amount
                          ? "border-chart-3 bg-chart-3/40"
                          : ""
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="proposalCategory">{t("Category *")}</Label>
                    <select
                      id="proposalCategory"
                      required
                      disabled={!proposal.transaction_type}
                      value={proposal.category}
                      onChange={(e) =>
                        setProposal({ ...proposal, category: e.target.value })
                      }
                      className={`flex h-11 w-full rounded-xl border px-4 py-2 text-sm outline-none transition-[border-color,box-shadow] duration-300 ease-organic focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 ${
                        isMissing("category") || !proposal.category
                          ? "border-chart-3 bg-chart-3/40"
                          : "border-input bg-card"
                      }`}
                    >
                      <option value="">{t("Select category...")}</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {t(cat)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="proposalDate">{t("Date *")}</Label>
                    <Input
                      id="proposalDate"
                      type="date"
                      required
                      value={proposal.transaction_date}
                      onChange={(e) =>
                        setProposal({
                          ...proposal,
                          transaction_date: e.target.value,
                        })
                      }
                      className={
                        isMissing("transaction_date") || !proposal.transaction_date
                          ? "border-chart-3 bg-chart-3/40"
                          : ""
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proposalDescription">{t("Description *")}</Label>
                  <Input
                    id="proposalDescription"
                    type="text"
                    required
                    placeholder={t("Short description of sale or expense")}
                    value={proposal.description}
                    onChange={(e) =>
                      setProposal({ ...proposal, description: e.target.value })
                    }
                    className={
                      isMissing("description") || !proposal.description
                        ? "border-chart-3 bg-chart-3/40"
                        : ""
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button type="submit" className="flex-1" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("Saving...")}
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        {copy.capture.confirmSave}
                      </>
                    )}
                  </Button>
                  {pendingProposals.length > 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={saving}
                      onClick={() => void handleConfirmAll()}
                    >
                      {copy.capture.confirmAll} ({pendingProposals.length})
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void handleCancelProposal()}
                  >
                    <X className="h-4 w-4" />
                    {t("Cancel")}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
