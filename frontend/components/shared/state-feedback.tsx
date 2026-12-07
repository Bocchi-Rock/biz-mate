"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useT } from "@/lib/i18n";

export function LoadingState({
  message,
}: {
  message?: string;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card p-10 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-brand" />
      <p className="text-sm text-muted-foreground">{message ?? t("Loading...")}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-input bg-card p-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-brand">
        <Inbox className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useT();
  return (
    <Alert variant="destructive" className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div>
          <p className="font-medium">{title ?? t("Something went wrong")}</p>
          <p className="mt-0.5 text-destructive">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("Retry")}
        </Button>
      ) : null}
    </Alert>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <Alert variant="success" className="flex items-center gap-2.5">
      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" />
      <span>{message}</span>
    </Alert>
  );
}
