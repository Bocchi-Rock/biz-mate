import * as React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  type AppLanguage,
  BUSINESS_TYPES,
  SUPPORTED_CURRENCIES,
  type Business,
  type HealthResponse,
} from "@bizmate/shared";
import { api } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

const CUSTOM_TYPE = "__custom__";

function resolveType(value: string) {
  return (BUSINESS_TYPES as readonly string[]).includes(value)
    ? { selected: value, custom: "" }
    : { selected: CUSTOM_TYPE, custom: value };
}

export function SettingsScreen({
  palette,
  language,
  activeBusiness,
  businesses,
  token,
  email,
  initialFullName,
  onSelectBusiness,
  onReload,
  onSignOut,
}: {
  palette: MobilePalette;
  language: AppLanguage;
  activeBusiness: Business;
  businesses: Business[];
  token: string;
  email: string;
  initialFullName: string;
  onSelectBusiness: (id: string) => void;
  onReload: (preferredId?: string) => Promise<void>;
  onSignOut: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const initialType = resolveType(activeBusiness.business_type);
  const [name, setName] = React.useState(activeBusiness.business_name);
  const [selectedType, setSelectedType] = React.useState(initialType.selected);
  const [customType, setCustomType] = React.useState(initialType.custom);
  const [currency, setCurrency] = React.useState(activeBusiness.currency);
  const [fullName, setFullName] = React.useState(initialFullName);
  const [newBusinessName, setNewBusinessName] = React.useState("");
  const [newBusinessType, setNewBusinessType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [newCustomType, setNewCustomType] = React.useState("");
  const [newCurrency, setNewCurrency] = React.useState("LKR");
  const [showNewForm, setShowNewForm] = React.useState(false);
  const [showDelete, setShowDelete] = React.useState(false);
  const [deleteText, setDeleteText] = React.useState("");
  const [showDeleteAccount, setShowDeleteAccount] = React.useState(false);
  const [deleteAccountEmail, setDeleteAccountEmail] = React.useState("");
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [accountDeletionEmailSent, setAccountDeletionEmailSent] = React.useState(false);
  const [accountDeletionLinkTtlMinutes, setAccountDeletionLinkTtlMinutes] =
    React.useState(30);
  const [deleteAccountError, setDeleteAccountError] = React.useState<string | null>(null);
  const [savingBusiness, setSavingBusiness] = React.useState(false);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = React.useState(true);
  const deleteAccountEmailMatches =
    deleteAccountEmail.trim().toLowerCase() === email.trim().toLowerCase();

  const checkHealth = React.useCallback(async () => {
    setCheckingHealth(true);
    setHealthError(null);
    try {
      setHealth(await api.checkBackendHealth());
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : t("Unable to reach FastAPI backend."));
    } finally {
      setCheckingHealth(false);
    }
  }, [language]);

  React.useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  async function saveBusiness() {
    const type = selectedType === CUSTOM_TYPE ? customType.trim() : selectedType;
    if (!name.trim() || !type) {
      setError(t("Business name and type are required."));
      return;
    }
    setSavingBusiness(true);
    setError(null);
    setNotice(null);
    try {
      await api.updateBusiness(activeBusiness.id, token, {
        business_name: name.trim(),
        business_type: type,
        currency,
      });
      setNotice(t("Business settings saved."));
      await onReload(activeBusiness.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to update business settings."));
    } finally {
      setSavingBusiness(false);
    }
  }

  async function saveProfile() {
    if (!fullName.trim()) {
      setError(t("Full name cannot be blank."));
      return;
    }
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      await api.updateMyProfile(token, { full_name: fullName.trim() });
      setNotice(t("Owner profile updated."));
      await onReload(activeBusiness.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to update owner profile."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function createBusiness() {
    const type = newBusinessType === CUSTOM_TYPE ? newCustomType.trim() : newBusinessType;
    if (!newBusinessName.trim() || !type) {
      setError(t("Business name and type are required."));
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const created = await api.createBusiness(token, {
        business_name: newBusinessName.trim(),
        business_type: type,
        currency: newCurrency,
      });
      setShowNewForm(false);
      setNewBusinessName("");
      setNewCustomType("");
      await onReload(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to create business."));
    } finally {
      setCreating(false);
    }
  }

  async function deleteBusiness() {
    if (
      businesses.length <= 1 ||
      deleteText.trim() !== activeBusiness.business_name.trim()
    ) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteBusiness(activeBusiness.id, token);
      const fallback = businesses.find((business) => business.id !== activeBusiness.id);
      setShowDelete(false);
      setDeleteText("");
      await onReload(fallback?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to delete business."));
    } finally {
      setDeleting(false);
    }
  }

  async function requestDeleteAccountConfirmation() {
    if (!deleteAccountEmailMatches) return;
    setDeletingAccount(true);
    setDeleteAccountError(null);
    setAccountDeletionEmailSent(false);
    try {
      const result = await api.requestAccountDeletionConfirmation(
        token,
        deleteAccountEmail.trim()
      );
      setAccountDeletionLinkTtlMinutes(result.expires_in_minutes);
      setAccountDeletionEmailSent(true);
    } catch (err) {
      setDeleteAccountError(
        err instanceof Error ? err.message : t("Unable to send confirmation email.")
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  const cardStyle = { backgroundColor: palette.card, borderColor: palette.border };
  const inputStyle = { borderColor: palette.border, color: palette.text };

  function renderTypePicker(
    value: string,
    setValue: (value: string) => void,
    customValue: string,
    setCustomValue: (value: string) => void
  ) {
    const typeOptions = [
      ...BUSINESS_TYPES.map((type) => ({ value: type, label: t(type) })),
      { value: CUSTOM_TYPE, label: t("Custom type...") },
    ];

    return (
      <>
        <Text style={[styles.label, { color: palette.text }]}>{t("Business Type")}</Text>
        <View style={styles.chipWrap}>
          {typeOptions.map((option) => {
            const selected = value === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setValue(option.value)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? palette.accent : palette.secondary,
                    borderColor: selected ? palette.primary : palette.border,
                  },
                ]}
              >
                <View style={styles.chipContent}>
                  <Text
                    style={{
                      color: selected ? palette.accentText : palette.text,
                      fontSize: 11,
                      fontWeight: selected ? "700" : "500",
                    }}
                  >
                    {option.label}
                  </Text>
                  {selected ? (
                    <Ionicons name="checkmark-circle" size={14} color={palette.primary} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {value === CUSTOM_TYPE ? (
          <TextInput
            placeholder={t("Custom business type")}
            placeholderTextColor={palette.muted}
            value={customValue}
            onChangeText={setCustomValue}
            style={[styles.input, inputStyle]}
          />
        ) : null}
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {notice ? (
        <View style={[styles.notice, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
          <Text style={{ color: palette.accentText, fontSize: 12 }}>{notice}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.notice, { borderColor: palette.danger }]}>
          <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
        </View>
      ) : null}

      <View style={[styles.healthCard, cardStyle]}>
        <View style={styles.healthInfo}>
          <Ionicons name="pulse-outline" size={17} color={palette.primary} />
          <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}>{t("Backend API:")}</Text>
          <Text style={{ color: health ? palette.primary : palette.muted, fontSize: 10, flexShrink: 1 }}>
            {checkingHealth ? t("Checking /health...") : health ? t("Connected ({status} · {environment})", { status: health.status, environment: health.environment }) : t("Offline")}
          </Text>
        </View>
        <Pressable disabled={checkingHealth} onPress={() => void checkHealth()}>
          <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{t("Check")}</Text>
        </Pressable>
        {healthError ? <Text style={{ color: palette.danger, fontSize: 10, width: "100%" }}>{healthError}</Text> : null}
      </View>

      <View style={[styles.card, cardStyle]}>
        <View style={styles.headingRow}>
          <Ionicons name="business-outline" size={18} color={palette.primary} />
          <Text style={[styles.heading, { color: palette.text }]}>{t("Active Business Details")}</Text>
        </View>
        <Text style={[styles.description, { color: palette.muted }]}>
          {t("Customize your business name, category, and display currency.")}
        </Text>
        <Text style={[styles.label, { color: palette.text }]}>{t("Business Name")}</Text>
        <TextInput value={name} onChangeText={setName} maxLength={120} style={[styles.input, inputStyle]} />
        {renderTypePicker(selectedType, setSelectedType, customType, setCustomType)}
        <Text style={[styles.label, { color: palette.text }]}>{t("Currency")}</Text>
        <View style={styles.chipWrap}>
          {SUPPORTED_CURRENCIES.map((item) => {
            const selected = currency === item.code;
            return (
              <Pressable
                key={item.code}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => setCurrency(item.code)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? palette.accent : palette.secondary,
                    borderColor: selected ? palette.primary : palette.border,
                  },
                ]}
              >
                <View style={styles.chipContent}>
                  <Text
                    style={{
                      color: selected ? palette.accentText : palette.text,
                      fontSize: 11,
                      fontWeight: selected ? "700" : "500",
                    }}
                  >
                    {t(item.label)}
                  </Text>
                  {selected ? (
                    <Ionicons name="checkmark-circle" size={14} color={palette.primary} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.help, { color: palette.muted }]}>
          {t("Changing currency updates display labels without converting existing recorded amounts.")}
        </Text>
        <Pressable disabled={savingBusiness} onPress={() => void saveBusiness()} style={[styles.button, { backgroundColor: palette.primary }]}>
          {savingBusiness ? <ActivityIndicator color={palette.primaryText} /> : (
            <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 12 }}>{t("Save Business Settings")}</Text>
          )}
        </Pressable>
      </View>

      <View style={[styles.card, cardStyle]}>
        <View style={styles.headingRow}>
          <Ionicons name="person-outline" size={18} color={palette.primary} />
          <Text style={[styles.heading, { color: palette.text }]}>{t("Owner Account")}</Text>
        </View>
        <Text style={[styles.description, { color: palette.muted }]}>
          {t("All businesses below are managed under your owner account.")}
        </Text>
        <Text style={[styles.label, { color: palette.text }]}>{t("Owner Full Name")}</Text>
        <TextInput value={fullName} onChangeText={setFullName} maxLength={120} style={[styles.input, inputStyle]} />
        <Text style={[styles.label, { color: palette.text }]}>{t("Email Address")}</Text>
        <TextInput value={email} editable={false} style={[styles.input, inputStyle, { opacity: 0.7 }]} />
        <Pressable disabled={savingProfile} onPress={() => void saveProfile()} style={[styles.button, styles.outlineButton, { borderColor: palette.border }]}>
          {savingProfile ? <ActivityIndicator color={palette.primary} /> : (
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>{t("Save Owner Name")}</Text>
          )}
        </Pressable>
      </View>

      <View style={[styles.card, cardStyle]}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.heading, { color: palette.text }]}>{t("Your Businesses ({count})", { count: businesses.length })}</Text>
            <Text style={[styles.description, { color: palette.muted }]}>
              {t("Switch between businesses or add another under the same owner account.")}
            </Text>
          </View>
          <Pressable onPress={() => setShowNewForm((shown) => !shown)}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>
              {showNewForm ? t("Cancel") : t("+ Add New")}
            </Text>
          </Pressable>
        </View>
        {showNewForm ? (
          <View style={[styles.createBox, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
            <Text style={[styles.label, { color: palette.text }]}>{t("Create a new business")}</Text>
            <TextInput
              placeholder={t("Business name")}
              placeholderTextColor={palette.muted}
              value={newBusinessName}
              onChangeText={setNewBusinessName}
              maxLength={120}
              style={[styles.input, inputStyle]}
            />
            {renderTypePicker(newBusinessType, setNewBusinessType, newCustomType, setNewCustomType)}
            <Text style={[styles.label, { color: palette.text }]}>{t("Currency")}</Text>
            <View style={styles.chipWrap}>
              {SUPPORTED_CURRENCIES.map((item) => {
                const selected = newCurrency === item.code;
                return (
                  <Pressable
                    key={item.code}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => setNewCurrency(item.code)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? palette.accent : palette.secondary,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.chipContent}>
                      <Text
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontSize: 11,
                          fontWeight: selected ? "700" : "500",
                        }}
                      >
                        {t(item.label)}
                      </Text>
                      {selected ? (
                        <Ionicons name="checkmark-circle" size={14} color={palette.primary} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Pressable disabled={creating} onPress={() => void createBusiness()} style={[styles.button, { backgroundColor: palette.primary }]}>
              {creating ? <ActivityIndicator color={palette.primaryText} /> : (
                <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 12 }}>{t("Create & Switch to Business")}</Text>
              )}
            </Pressable>
          </View>
        ) : null}
        {businesses.map((business) => {
          const isActive = business.id === activeBusiness.id;
          return (
            <View key={business.id} style={[styles.businessRow, { borderTopColor: palette.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontSize: 13, fontWeight: "700" }}>
                  {business.business_name} ({business.currency}){isActive ? ` · ${t("Active")}` : ""}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 11 }}>{t(business.business_type)}</Text>
              </View>
              {isActive ? (
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>{t("✓ Selected")}</Text>
              ) : (
                <Pressable onPress={() => onSelectBusiness(business.id)} style={[styles.outlineButton, { borderColor: palette.border }]}>
                  <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{t("Switch")}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>

      <View style={[styles.card, styles.dangerCard, cardStyle, { borderColor: `${palette.danger}66` }]}>
        <View style={styles.headingRow}>
          <Ionicons name="warning-outline" size={18} color={palette.danger} />
          <Text style={[styles.heading, { color: palette.danger }]}>{t("Danger Zone")}</Text>
        </View>
        <Text style={[styles.description, { color: palette.muted }]}>
          {t("Permanently delete the active business and all of its transactions and receipts.")}
        </Text>
        {businesses.length <= 1 ? (
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {t("You must keep at least one business on your account. Add another business before deleting {business}.", { business: activeBusiness.business_name })}
          </Text>
        ) : !showDelete ? (
          <Pressable onPress={() => setShowDelete(true)} style={[styles.button, { backgroundColor: palette.danger }]}>
            <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 12 }}>{t("Delete business")}</Text>
          </Pressable>
        ) : (
          <View style={[styles.dangerPanel, { borderColor: `${palette.danger}66`, backgroundColor: palette.secondary }]}>
            <View style={styles.dangerMessage}>
              <Ionicons name="warning-outline" size={18} color={palette.danger} />
              <Text style={{ color: palette.danger, fontSize: 12, fontWeight: "700", flex: 1 }}>
                {t("Type the exact business name to confirm deletion of all financial records.")}
              </Text>
            </View>
            <Text style={{ color: palette.muted, fontSize: 10, fontWeight: "700" }}>
              {t("Business Name")}
            </Text>
            <View style={[styles.businessNameHighlight, { borderColor: `${palette.danger}55`, backgroundColor: palette.card }]}>
              <Text style={{ color: palette.text, fontSize: 13, fontWeight: "700" }}>
                {activeBusiness.business_name}
              </Text>
            </View>
            <TextInput
              accessibilityLabel={t("Confirm business name for deletion")}
              placeholder={activeBusiness.business_name}
              placeholderTextColor={palette.muted}
              value={deleteText}
              onChangeText={setDeleteText}
              style={[styles.input, inputStyle, { backgroundColor: palette.card }]}
            />
            <View style={styles.buttonRow}>
              <Pressable
                disabled={deleting || deleteText.trim() !== activeBusiness.business_name.trim()}
                onPress={() => void deleteBusiness()}
                style={[styles.button, { flex: 1, backgroundColor: palette.danger, opacity: deleteText.trim() === activeBusiness.business_name.trim() ? 1 : 0.5 }]}
              >
                {deleting ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: "#ffffff", textAlign: "center", fontSize: 11, fontWeight: "700" }}>{t("Permanently delete business")}</Text>}
              </Pressable>
              <Pressable onPress={() => { setShowDelete(false); setDeleteText(""); }} style={[styles.outlineButton, { borderColor: palette.border }]}>
                <Text style={{ color: palette.text, fontSize: 11 }}>{t("Cancel")}</Text>
              </Pressable>
            </View>
          </View>
        )}
        <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: `${palette.danger}33`, gap: 12 }}>
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
          </Text>
          {!showDeleteAccount ? (
            <Pressable
              onPress={() => {
                setShowDeleteAccount(true);
                setDeleteAccountEmail("");
                setDeleteAccountError(null);
                setAccountDeletionEmailSent(false);
              }}
              style={[styles.button, { backgroundColor: palette.danger }]}
            >
              <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 12 }}>{t("Disband account")}</Text>
            </Pressable>
          ) : (
            <View style={[styles.dangerPanel, { borderColor: `${palette.danger}66`, backgroundColor: palette.secondary }]}>
              {deleteAccountError ? (
                <Text accessibilityRole="alert" style={{ color: palette.danger, fontSize: 12 }}>
                  {deleteAccountError}
                </Text>
              ) : null}
              {accountDeletionEmailSent ? (
                <Text accessibilityRole="text" style={{ color: palette.primary, fontSize: 12 }}>
                  {t("Confirmation email sent. Open the link in your inbox to complete account deletion.")}
                  {" "}{t("This link expires in {minutes} minutes.", {
                    minutes: accountDeletionLinkTtlMinutes,
                  })}
                </Text>
              ) : null}
              <View style={styles.dangerMessage}>
                <Ionicons name="warning-outline" size={18} color={palette.danger} />
                <Text style={{ color: palette.danger, fontSize: 12, fontWeight: "700", flex: 1 }}>
                  {t("Permanently delete your account, businesses, transactions, and receipts. This cannot be undone.")}
                </Text>
              </View>
              <Text style={{ color: palette.muted, fontSize: 12 }}>
                {t("Type your account email to confirm permanent deletion.")}
              </Text>
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{email}</Text>
              <TextInput
                accessibilityLabel={t("Type your account email to confirm permanent deletion.")}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder={email}
                placeholderTextColor={palette.muted}
                value={deleteAccountEmail}
                onChangeText={(value) => {
                  setDeleteAccountEmail(value);
                  setAccountDeletionEmailSent(false);
                  setDeleteAccountError(null);
                }}
                style={[styles.input, inputStyle, { backgroundColor: palette.card }]}
              />
              <View style={styles.buttonRow}>
                <Pressable
                  disabled={!deleteAccountEmailMatches || deletingAccount}
                  onPress={() => void requestDeleteAccountConfirmation()}
                  style={[styles.outlineButton, { flex: 1, borderColor: palette.danger, opacity: deleteAccountEmailMatches ? 1 : 0.5 }]}
                >
                  {deletingAccount ? (
                    <>
                      <ActivityIndicator color={palette.danger} />
                      <Text style={{ color: palette.danger, textAlign: "center", fontSize: 11, fontWeight: "700" }}>
                        {t("Sending confirmation email...")}
                      </Text>
                    </>
                  ) : (
                    <Text style={{ color: palette.danger, textAlign: "center", fontSize: 11, fontWeight: "700" }}>
                      {t("Send confirmation email")}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  disabled={deletingAccount}
                  onPress={() => {
                    setShowDeleteAccount(false);
                    setDeleteAccountEmail("");
                    setDeleteAccountError(null);
                    setAccountDeletionEmailSent(false);
                  }}
                  style={[styles.outlineButton, { borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 11 }}>{t("Cancel")}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>

      <Pressable onPress={onSignOut} style={[styles.button, { backgroundColor: palette.danger }]}>
        <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 13 }}>{t("Sign out")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 15 },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  heading: { fontSize: 15, fontWeight: "700" },
  description: { fontSize: 11, marginTop: 4, marginBottom: 10 },
  label: { fontSize: 11, fontWeight: "700", marginBottom: 6, marginTop: 6 },
  help: { fontSize: 10, marginTop: -4, marginBottom: 10 },
  input: { minHeight: 43, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, marginBottom: 9, fontSize: 13 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 8 },
  chip: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 7 },
  chipContent: { flexDirection: "row", alignItems: "center", gap: 5 },
  dangerCard: { borderWidth: 1 },
  dangerPanel: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 9, marginTop: 4 },
  dangerMessage: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 2 },
  businessNameHighlight: { borderWidth: 1, borderRadius: 10, padding: 10 },
  button: { minHeight: 42, borderRadius: 11, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 10, marginTop: 6 },
  outlineButton: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  createBox: { borderWidth: 1, borderRadius: 12, padding: 11, marginVertical: 8 },
  businessRow: { flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, paddingVertical: 11 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 11 },
  healthCard: { borderWidth: 1, borderRadius: 14, padding: 12, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  healthInfo: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, flex: 1 },
  buttonRow: { flexDirection: "row", alignItems: "center", gap: 7 },
});
