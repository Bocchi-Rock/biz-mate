"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { confirmAccountDeletion } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function subscribeToLocationHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getDeletionTokenFromHash() {
  const fragment = window.location.hash.slice(1);
  return new URLSearchParams(fragment).get("token")?.trim() ?? "";
}

export function AccountDeletionConfirmation() {
  const { t } = useT();
  const token = React.useSyncExternalStore(
    subscribeToLocationHash,
    getDeletionTokenFromHash,
    () => null
  );
  const [confirming, setConfirming] = React.useState(false);
  const [deleted, setDeleted] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [localSignOutError, setLocalSignOutError] = React.useState(false);

  async function handleConfirmDeletion() {
    if (!token || confirming || deleted) return;
    setConfirming(true);
    setError(null);
    try {
      await confirmAccountDeletion(token);
      setDeleted(true);
      try {
        const { error: signOutError } = await createClient().auth.signOut({ scope: "local" });
        if (signOutError) {
          console.error("Account was deleted, but local session cleanup failed.", signOutError);
          setLocalSignOutError(true);
        }
      } catch (signOutError) {
        console.error("Account was deleted, but local session cleanup failed.", signOutError);
        setLocalSignOutError(true);
      }
    } catch (confirmationError) {
      setError(
        confirmationError instanceof Error
          ? confirmationError.message
          : t("Unable to delete account.")
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-lg border-destructive/25">
        <CardHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            {deleted ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
          </div>
          <CardTitle>{t("Confirm account deletion")}</CardTitle>
          <CardDescription>
            {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <Alert variant="destructive">{error}</Alert> : null}
          {token === null ? (
            <p className="text-sm text-muted-foreground">{t("Loading confirmation link...")}</p>
          ) : !token ? (
            <Alert variant="destructive">
              {t("This confirmation link is missing or expired. Request a new email from Settings.")}
            </Alert>
          ) : deleted ? (
            <>
              <Alert variant="success">
                {t("Your account and its data have been permanently deleted.")}
              </Alert>
              {localSignOutError ? (
                <Alert variant="destructive">
                  {t("Account deleted, but this device could not clear its saved session.")}
                </Alert>
              ) : null}
              <Button asChild className="w-full">
                <Link href="/login">{t("Sign in")}</Link>
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {t("This link expires in {minutes} minutes.", { minutes: 30 })}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild type="button" variant="outline">
                  <Link href="/login">{t("Cancel")}</Link>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={confirming}
                  onClick={() => void handleConfirmDeletion()}
                >
                  {confirming ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("Deleting account...")}
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      {t("Permanently delete account")}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
