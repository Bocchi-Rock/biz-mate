"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Check,
  Loader2,
  Mail,
  Plus,
  Save,
  Trash2,
  User,
} from "lucide-react";
import {
  createBusiness,
  getAccountDeletionStatus,
  requestAccountDeletionConfirmation,
  deleteBusiness,
  updateBusiness,
  updateMyProfile,
} from "@/lib/api";
import { setActiveBusinessCookie } from "@/lib/active-business";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES } from "@/lib/constants";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { Business } from "@/types/database";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SettingsClientProps {
  activeBusiness: Business;
  businesses: Business[];
  email: string;
  initialFullName: string;
}

const CUSTOM_TYPE_VALUE = "__custom__";

function resolveInitialTypeState(rawType: string): {
  selected: string;
  custom: string;
} {
  if ((BUSINESS_TYPES as readonly string[]).includes(rawType)) {
    return { selected: rawType, custom: "" };
  }
  return { selected: CUSTOM_TYPE_VALUE, custom: rawType };
}

export function SettingsClient({
  activeBusiness,
  businesses,
  email,
  initialFullName,
}: SettingsClientProps) {
  const router = useRouter();
  const { t } = useT();
  const initialType = resolveInitialTypeState(activeBusiness.business_type);

  // Active business form state
  const [businessName, setBusinessName] = React.useState(activeBusiness.business_name);
  const [selectedType, setSelectedType] = React.useState(initialType.selected);
  const [customType, setCustomType] = React.useState(initialType.custom);
  const [currency, setCurrency] = React.useState(activeBusiness.currency);
  const [savingBusiness, setSavingBusiness] = React.useState(false);
  const [businessError, setBusinessError] = React.useState<string | null>(null);
  const [businessSuccess, setBusinessSuccess] = React.useState<string | null>(null);

  // Owner profile form state
  const [fullName, setFullName] = React.useState(initialFullName);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [profileError, setProfileError] = React.useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = React.useState<string | null>(null);

  // Create new business inline state
  const [showNewForm, setShowNewForm] = React.useState(false);
  const [newBusinessName, setNewBusinessName] = React.useState("");
  const [newBusinessType, setNewBusinessType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [newCustomType, setNewCustomType] = React.useState("");
  const [newCurrency, setNewCurrency] = React.useState("LKR");
  const [creatingBusiness, setCreatingBusiness] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  // Delete business confirmation state
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingBusiness, setDeletingBusiness] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = React.useState(false);
  const [deleteAccountConfirmEmail, setDeleteAccountConfirmEmail] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [accountDeletionEmailSent, setAccountDeletionEmailSent] = React.useState(false);
  const [accountDeletionLinkTtlMinutes, setAccountDeletionLinkTtlMinutes] =
    React.useState(30);
  const [deleteAccountError, setDeleteAccountError] = React.useState<string | null>(null);
  const [accountDeletionDebug, setAccountDeletionDebug] = React.useState(false);

  const canDeleteBusiness = businesses.length > 1;
  const deleteNameMatches =
    deleteConfirmText.trim() === activeBusiness.business_name.trim();
  const deleteAccountEmailMatches =
    deleteAccountConfirmEmail.trim().toLowerCase() === email.trim().toLowerCase();

  React.useEffect(() => {
    if (!showDeleteAccountConfirm) return;
    void getAccountDeletionStatus()
      .then((status) => setAccountDeletionDebug(status.debug))
      .catch(() => setAccountDeletionDebug(false));
  }, [showDeleteAccountConfirm]);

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

  async function handleSaveBusiness(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusinessError(null);
    setBusinessSuccess(null);

    const trimmedName = businessName.trim();
    const resolvedType =
      selectedType === CUSTOM_TYPE_VALUE ? customType.trim() : selectedType.trim();

    if (!trimmedName) {
      setBusinessError(t("Business name cannot be blank."));
      return;
    }
    if (!resolvedType) {
      setBusinessError(t("Please enter a business type."));
      return;
    }

    setSavingBusiness(true);
    try {
      const token = await getAccessToken();
      await updateBusiness(activeBusiness.id, token, {
        business_name: trimmedName,
        business_type: resolvedType,
        currency,
      });
      setBusinessSuccess(t("Business settings saved."));
      router.refresh();
    } catch (err) {
      setBusinessError(
        err instanceof Error ? err.message : t("Failed to update business settings.")
      );
    } finally {
      setSavingBusiness(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const trimmedFullName = fullName.trim();
    if (!trimmedFullName) {
      setProfileError(t("Full name cannot be blank."));
      return;
    }

    setSavingProfile(true);
    try {
      const token = await getAccessToken();
      await updateMyProfile(token, { full_name: trimmedFullName });
      setProfileSuccess(t("Owner profile updated."));
      router.refresh();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : t("Failed to update owner profile.")
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateBusiness(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);

    const trimmedName = newBusinessName.trim();
    const resolvedType =
      newBusinessType === CUSTOM_TYPE_VALUE
        ? newCustomType.trim()
        : newBusinessType.trim();

    if (!trimmedName) {
      setCreateError(t("Please enter a business name."));
      return;
    }
    if (!resolvedType) {
      setCreateError(t("Please enter a business type."));
      return;
    }

    setCreatingBusiness(true);
    try {
      const token = await getAccessToken();
      const created = await createBusiness(token, {
        business_name: trimmedName,
        business_type: resolvedType,
        currency: newCurrency,
      });
      setActiveBusinessCookie(created.id);
      setNewBusinessName("");
      setNewCustomType("");
      setShowNewForm(false);
      router.refresh();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : t("Unable to create business.")
      );
    } finally {
      setCreatingBusiness(false);
    }
  }

  function handleSwitchBusiness(businessId: string) {
    if (businessId === activeBusiness.id) return;
    setActiveBusinessCookie(businessId);
    router.refresh();
  }

  async function handleDeleteBusiness() {
    if (!canDeleteBusiness || !deleteNameMatches) return;
    setDeleteError(null);
    setDeletingBusiness(true);
    try {
      const token = await getAccessToken();
      await deleteBusiness(activeBusiness.id, token);
      const fallback = businesses.find((b) => b.id !== activeBusiness.id);
      if (fallback) {
        setActiveBusinessCookie(fallback.id);
      }
      setShowDeleteConfirm(false);
      setDeleteConfirmText("");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : t("Unable to delete business.")
      );
    } finally {
      setDeletingBusiness(false);
    }
  }

  async function handleRequestAccountDeletionConfirmation() {
    if (!deleteAccountEmailMatches) return;
    setDeleteAccountError(null);
    setAccountDeletionEmailSent(false);
    setDeletingAccount(true);
    try {
      const token = await getAccessToken();
      const result = await requestAccountDeletionConfirmation(
        token,
        deleteAccountConfirmEmail.trim()
      );
      if (accountDeletionDebug) {
        await createClient().auth.signOut();
        router.push("/");
        router.refresh();
        return;
      }
      setAccountDeletionLinkTtlMinutes(result.expires_in_minutes);
      setAccountDeletionEmailSent(true);
    } catch (err) {
      setDeleteAccountError(
        err instanceof Error
          ? err.message
          : t("Unable to send confirmation email.")
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Editable Active Business Details */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-brand" />
              <CardTitle>{t("Active Business Details")}</CardTitle>
            </div>
            <CardDescription>
              {t("Customize your business name, category, and display currency.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveBusiness(e)} className="space-y-4">
              {businessError ? <Alert variant="destructive">{businessError}</Alert> : null}
              {businessSuccess ? <Alert variant="success">{businessSuccess}</Alert> : null}

              <div className="space-y-2">
                <Label htmlFor="settingsBusinessName">{t("Business Name")}</Label>
                <Input
                  id="settingsBusinessName"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="settingsBusinessType">{t("Business Type")}</Label>
                <Select value={selectedType} onValueChange={setSelectedType}>
                  <SelectTrigger id="settingsBusinessType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BUSINESS_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {t(type)}
                      </SelectItem>
                    ))}
                    <SelectItem value={CUSTOM_TYPE_VALUE}>
                      {t("Custom business type...")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {selectedType === CUSTOM_TYPE_VALUE ? (
                <div className="space-y-2">
                  <Label htmlFor="settingsCustomType">{t("Custom Business Type")}</Label>
                  <Input
                    id="settingsCustomType"
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    placeholder={t("e.g., Bakery & Pastry Shop")}
                    maxLength={80}
                    required
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="settingsCurrency">{t("Currency")}</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger id="settingsCurrency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_CURRENCIES.map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {t(item.label)}
                      </SelectItem>
                    ))}
                    {!SUPPORTED_CURRENCIES.some((c) => c.code === currency) ? (
                      <SelectItem value={currency}>{currency}</SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {t("Changing currency updates display labels without converting existing recorded amounts.")}
                </p>
              </div>

              <Button type="submit" disabled={savingBusiness}>
                {savingBusiness ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("Saving...")}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {t("Save Business Settings")}
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Editable Owner Account */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-brand" />
              <CardTitle>{t("Owner Account")}</CardTitle>
            </div>
            <CardDescription>
              {t("All businesses below are managed under your owner account.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              {profileError ? <Alert variant="destructive">{profileError}</Alert> : null}
              {profileSuccess ? <Alert variant="success">{profileSuccess}</Alert> : null}

              <div className="space-y-2">
                <Label htmlFor="ownerFullName">{t("Owner Full Name")}</Label>
                <Input
                  id="ownerFullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("Your full name")}
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ownerEmail">{t("Email Address")}</Label>
                <Input id="ownerEmail" value={email} disabled />
              </div>

              <Button type="submit" variant="outline" disabled={savingProfile}>
                {savingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("Updating...")}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {t("Save Owner Name")}
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Multi-Business Management */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("Your Businesses ({count})", { count: businesses.length })}</CardTitle>
            <CardDescription>
              {t("Switch between your businesses or add a new business under the same owner account.")}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant={showNewForm ? "outline" : "default"}
            size="sm"
            onClick={() => {
              setShowNewForm((prev) => !prev);
              setCreateError(null);
            }}
          >
            <Plus className="h-4 w-4" />
            {showNewForm ? t("Cancel") : t("Add New Business")}
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {showNewForm ? (
            <form
              onSubmit={(e) => void handleCreateBusiness(e)}
              className="space-y-4 rounded-xl border border-primary/30 bg-accent/40 p-4"
            >
              <p className="text-sm font-semibold text-foreground">
                {t("Create a new business")}
              </p>
              {createError ? <Alert variant="destructive">{createError}</Alert> : null}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="newBizName">{t("Business Name")}</Label>
                  <Input
                    id="newBizName"
                    value={newBusinessName}
                    onChange={(e) => setNewBusinessName(e.target.value)}
                    placeholder={t("e.g., Lanka Bakery")}
                    maxLength={120}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="newBizType">{t("Business Type")}</Label>
                  <Select value={newBusinessType} onValueChange={setNewBusinessType}>
                    <SelectTrigger id="newBizType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BUSINESS_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {t(type)}
                        </SelectItem>
                      ))}
                      <SelectItem value={CUSTOM_TYPE_VALUE}>
                        {t("Custom business type...")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="newBizCurrency">{t("Currency")}</Label>
                  <Select value={newCurrency} onValueChange={setNewCurrency}>
                    <SelectTrigger id="newBizCurrency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_CURRENCIES.map((item) => (
                        <SelectItem key={item.code} value={item.code}>
                          {t(item.label)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {newBusinessType === CUSTOM_TYPE_VALUE ? (
                <div className="space-y-1.5">
                  <Label htmlFor="newBizCustomType">{t("Custom Business Type")}</Label>
                  <Input
                    id="newBizCustomType"
                    value={newCustomType}
                    onChange={(e) => setNewCustomType(e.target.value)}
                    placeholder={t("e.g., Spice Wholesale")}
                    maxLength={80}
                    required
                  />
                </div>
              ) : null}

              <Button type="submit" disabled={creatingBusiness}>
                {creatingBusiness ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("Creating...")}
                  </>
                ) : (
                  t("Create & Switch to Business")
                )}
              </Button>
            </form>
          ) : null}

          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {businesses.map((biz) => {
              const isActive = biz.id === activeBusiness.id;
              return (
                <div
                  key={biz.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground truncate">
                        {biz.business_name}
                      </span>
                      <Badge variant="neutral">{biz.currency}</Badge>
                      {isActive ? <Badge variant="default">{t("Active")}</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{t(biz.business_type)}</p>
                  </div>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                      <Check className="h-4 w-4" />
                      {t("Selected")}
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSwitchBusiness(biz.id)}
                    >
                      {t("Switch")}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone — Delete Business */}
      <Card className="overflow-hidden border-destructive/30">
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <CardTitle className="text-destructive">{t("Danger Zone")}</CardTitle>
          </div>
          <CardDescription>
            {t("Permanently delete the active business and all of its transactions and receipts.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {deleteError ? <Alert variant="destructive">{deleteError}</Alert> : null}

          {!canDeleteBusiness ? (
            <p className="text-sm text-muted-foreground">
              {t("You must keep at least one business on your account. Add another business before deleting {business}.", {
                business: activeBusiness.business_name,
              })}
            </p>
          ) : !showDeleteConfirm ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                {t("Delete {business} permanently. This action cannot be undone.", {
                  business: activeBusiness.business_name,
                })}
              </p>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setShowDeleteConfirm(true);
                  setDeleteConfirmText("");
                  setDeleteError(null);
                }}
              >
                <Trash2 className="h-4 w-4" />
                {t("Delete business")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-destructive/30 bg-destructive/[0.04] p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-4" />
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-destructive">
                    {t("Delete {business} permanently. This action cannot be undone.", {
                      business: activeBusiness.business_name,
                    })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("To confirm deletion of {business} and all its financial records, type its exact name below:", {
                      business: activeBusiness.business_name,
                    })}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-destructive/20 bg-card px-3.5 py-2.5">
                <p className="text-xs font-medium text-muted-foreground">{t("Business Name")}</p>
                <p className="mt-0.5 break-words text-sm font-semibold text-foreground">
                  {activeBusiness.business_name}
                </p>
              </div>
              <Input
                aria-label={t("Confirm business name for deletion")}
                placeholder={activeBusiness.business_name}
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="focus-visible:border-destructive focus-visible:ring-destructive/20"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  disabled={!deleteNameMatches || deletingBusiness}
                  onClick={() => void handleDeleteBusiness()}
                >
                  {deletingBusiness ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("Deleting...")}
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      {t("Permanently delete business")}
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={deletingBusiness}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setDeleteConfirmText("");
                  }}
                >
                  {t("Cancel")}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-4 border-t border-destructive/20 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
              </p>
              {!showDeleteAccountConfirm ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    setShowDeleteAccountConfirm(true);
                    setDeleteAccountConfirmEmail("");
                    setDeleteAccountError(null);
                    setAccountDeletionEmailSent(false);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  {t("Disband account")}
                </Button>
              ) : null}
            </div>
            {showDeleteAccountConfirm ? (
              <div className="space-y-4 rounded-2xl border border-destructive/30 bg-destructive/[0.04] p-4 sm:p-5">
                {deleteAccountError ? (
                  <Alert variant="destructive">{deleteAccountError}</Alert>
                ) : null}
                {accountDeletionEmailSent ? (
                  <Alert variant="success">
                    {t("Confirmation email sent. Open the link in your inbox to complete account deletion.")}
                    <p className="mt-1">
                      {t("This link expires in {minutes} minutes.", {
                        minutes: accountDeletionLinkTtlMinutes,
                      })}
                    </p>
                  </Alert>
                ) : null}
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <AlertTriangle className="size-4" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-destructive">
                      {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("Type your account email to confirm permanent deletion.")}
                    </p>
                    {accountDeletionDebug ? (
                      <p className="text-xs font-medium text-destructive">
                        {t("DEBUG=true: matching your email will delete the account immediately without sending an email.")}
                      </p>
                    ) : null}
                    <p className="break-all text-sm font-semibold text-foreground">{email}</p>
                  </div>
                </div>
                <Input
                  type="email"
                  autoComplete="email"
                  aria-label={t("Type your account email to confirm permanent deletion.")}
                  placeholder={email}
                  value={deleteAccountConfirmEmail}
                  onChange={(event) => {
                    setDeleteAccountConfirmEmail(event.target.value);
                    setAccountDeletionEmailSent(false);
                    setDeleteAccountError(null);
                  }}
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="border-destructive text-destructive hover:bg-destructive/10"
                    disabled={!deleteAccountEmailMatches || deletingAccount}
                    onClick={() => void handleRequestAccountDeletionConfirmation()}
                  >
                    {deletingAccount ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {accountDeletionDebug ? t("Confirming account deletion...") : t("Sending confirmation email...")}
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4" />
                        {accountDeletionDebug ? t("Confirm") : t("Send confirmation email")}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deletingAccount}
                    onClick={() => {
                      setShowDeleteAccountConfirm(false);
                      setDeleteAccountConfirmEmail("");
                      setDeleteAccountError(null);
                      setAccountDeletionEmailSent(false);
                    }}
                  >
                    {t("Cancel")}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
