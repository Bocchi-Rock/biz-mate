"use client";

import * as React from "react";
import {
  Camera,
  Check,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  SALE_CATEGORIES,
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

interface ProposalDraft {
  transaction_type: TransactionType;
  amount: string;
  currency: string;
  description: string;
  category: string;
  transaction_date: string;
  source_note: string;
}

const SAMPLE_TEXT_PROMPTS = [
  "I sold groceries worth 12,500 rupees today.",
  "I spent 3,000 rupees buying products from my supplier.",
  "Paid 1,500 rupees for electricity.",
];

export function UniversalAiCapture({ currency = "LKR" }: { currency?: string }) {
  const [mode, setMode] = React.useState<"receipt" | "text">("receipt");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [textInput, setTextInput] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [proposal, setProposal] = React.useState<ProposalDraft | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setStatusMessage(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      setError("Unsupported file format. Upload a receipt image (PNG, JPG, WebP) or PDF.");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
  }

  function handleSimulateExtraction() {
    setError(null);
    setStatusMessage(null);

    if (mode === "receipt" && !selectedFile) {
      setError("Please select a receipt image first.");
      return;
    }
    if (mode === "text" && !textInput.trim()) {
      setError("Please enter a transaction description first.");
      return;
    }

    setProcessing(true);
    const today = new Date().toISOString().slice(0, 10);

    // Day 1 UI shell preview only — Day 3 replaces this with live backend Gemini extraction.
    setTimeout(() => {
      if (mode === "receipt") {
        setProposal({
          transaction_type: "expense",
          amount: "",
          currency,
          description: selectedFile ? `Receipt: ${selectedFile.name}` : "Supplier receipt",
          category: "Stock Purchase",
          transaction_date: today,
          source_note:
            "Day 1 UI preview: missing amount highlighted for manual entry until Day 3 Gemini vision is wired.",
        });
      } else {
        setProposal({
          transaction_type: "sale",
          amount: "",
          currency,
          description: textInput.trim(),
          category: "Product Sales",
          transaction_date: today,
          source_note:
            "Day 1 UI preview: enter or verify the exact amount before confirming.",
        });
      }
      setProcessing(false);
    }, 350);
  }

  function handleConfirmProposal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!proposal) return;

    const numeric = Number(proposal.amount);
    if (!proposal.amount.trim() || Number.isNaN(numeric) || numeric <= 0) {
      setError("Please enter a valid positive amount before confirming.");
      return;
    }

    setStatusMessage(
      `Proposal reviewed (${proposal.transaction_type.toUpperCase()} · ${proposal.currency} ${proposal.amount}). Database saving activates on Day 2/Day 3.`
    );
    setProposal(null);
  }

  function handleCancelProposal() {
    setProposal(null);
    setError(null);
    setStatusMessage("Proposal discarded. No transaction was saved.");
  }

  const categories =
    proposal?.transaction_type === "sale" ? SALE_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <Alert variant="default">
        <span className="font-medium">Human-in-the-loop rule:</span>{" "}
        AI never saves financial records automatically. Review and edit every proposal
        before confirming. (Gemini backend extraction connects on Day 3.)
      </Alert>

      {statusMessage ? <SuccessBanner message={statusMessage} /> : null}
      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Input Capture */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>1. Capture Input</CardTitle>
              <Badge variant="default">Day 1 UI Shell</Badge>
            </div>
            <CardDescription>
              Upload a receipt photo or describe your sale or expense in plain language.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-neutral-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("receipt");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === "receipt"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Camera className="h-4 w-4" />
                Receipt Photo
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("text");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  mode === "text"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <FileText className="h-4 w-4" />
                Text Input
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
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
                  <Upload className="h-6 w-6 text-emerald-600" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-neutral-800">
                      {selectedFile ? selectedFile.name : "Upload supplier or shop receipt"}
                    </p>
                    <p className="text-xs text-neutral-500">
                      PNG, JPG, WebP, or PDF up to 5 MB
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose receipt file
                  </Button>
                </div>

                {previewUrl ? (
                  <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Uploaded receipt preview"
                      className="max-h-56 w-full rounded object-contain"
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                <Label htmlFor="nlTransaction">Describe your transaction</Label>
                <textarea
                  id="nlTransaction"
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="e.g., I sold groceries worth 12,500 rupees today."
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                />
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_TEXT_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setTextInput(sample)}
                      className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs text-neutral-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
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
              onClick={handleSimulateExtraction}
              disabled={processing}
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI analyzing input...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Extract transaction proposal
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Right: Editable Proposal */}
        <Card>
          <CardHeader>
            <CardTitle>2. Review & Confirm Proposal</CardTitle>
            <CardDescription>
              Verify extracted values, fill any missing fields, and confirm to save.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {processing ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                <p className="text-sm text-neutral-600">Preparing editable proposal...</p>
              </div>
            ) : !proposal ? (
              <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-8 text-center">
                <p className="text-sm font-medium text-neutral-700">
                  No active proposal yet
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Upload a receipt or enter text on the left to preview the editable confirmation form.
                </p>
              </div>
            ) : (
              <form onSubmit={handleConfirmProposal} className="space-y-4">
                <Alert variant="warning">{proposal.source_note}</Alert>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="proposalType">Type</Label>
                    <select
                      id="proposalType"
                      value={proposal.transaction_type}
                      onChange={(e) => {
                        const nextType = e.target.value as TransactionType;
                        setProposal({
                          ...proposal,
                          transaction_type: nextType,
                          category:
                            nextType === "sale"
                              ? SALE_CATEGORIES[0]
                              : EXPENSE_CATEGORIES[0],
                        });
                      }}
                      className="flex h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="sale">Sale</option>
                      <option value="expense">Expense</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="proposalAmount">
                      Amount ({proposal.currency}) *
                    </Label>
                    <Input
                      id="proposalAmount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="0.00"
                      value={proposal.amount}
                      onChange={(e) =>
                        setProposal({ ...proposal, amount: e.target.value })
                      }
                      className={!proposal.amount ? "border-amber-400 bg-amber-50/40" : ""}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="proposalCategory">Category</Label>
                    <select
                      id="proposalCategory"
                      value={proposal.category}
                      onChange={(e) =>
                        setProposal({ ...proposal, category: e.target.value })
                      }
                      className="flex h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="proposalDate">Date</Label>
                    <Input
                      id="proposalDate"
                      type="date"
                      required
                      value={proposal.transaction_date}
                      onChange={(e) =>
                        setProposal({ ...proposal, transaction_date: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proposalDescription">Description</Label>
                  <Input
                    id="proposalDescription"
                    type="text"
                    required
                    value={proposal.description}
                    onChange={(e) =>
                      setProposal({ ...proposal, description: e.target.value })
                    }
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button type="submit" className="flex-1">
                    <Check className="h-4 w-4" />
                    Confirm & save
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelProposal}
                  >
                    <X className="h-4 w-4" />
                    Cancel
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
