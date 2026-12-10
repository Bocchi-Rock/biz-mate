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
import type { AppLanguage } from "@bizmate/shared";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES, type Business } from "@bizmate/shared";
import { api } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette, ThemeMode } from "../lib/theme";

export function OnboardingScreen({
  palette,
  theme,
  onToggleTheme,
  language,
  token,
  canCancel,
  onChangeLanguage,
  onCreated,
  onCancel,
}: {
  palette: MobilePalette;
  theme: ThemeMode;
  onToggleTheme: () => void;
  language: AppLanguage;
  token: string;
  canCancel: boolean;
  onChangeLanguage: (language: AppLanguage) => void;
  onCreated: (biz: Business) => void;
  onCancel?: () => void;
}) {
  const t = (source: string) => translateMobileText(language, source);
  const [name, setName] = React.useState("");
  const [bizType, setBizType] = React.useState<string>(BUSINESS_TYPES[0]);
  const [customBizType, setCustomBizType] = React.useState("");
  const [currency, setCurrency] = React.useState("LKR");
  const [typeMenuOpen, setTypeMenuOpen] = React.useState(false);
  const [currencyMenuOpen, setCurrencyMenuOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate() {
    if (!name.trim()) {
      setError(t("Please enter your business name."));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const effectiveType = bizType === "Other Small Business" && customBizType.trim()
        ? customBizType.trim()
        : bizType;
      const created = await api.createBusiness(token, {
        business_name: name.trim(),
        business_type: effectiveType,
        currency,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Unable to create business."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={[styles.preferenceRow, { zIndex: 20 }]}>
        <View style={[styles.languageRow, { backgroundColor: palette.secondary, borderColor: palette.border }]}>
          {(["en", "si", "ta"] as const).map((code) => (
            <Pressable
              key={code}
              onPress={() => onChangeLanguage(code)}
              style={[
                styles.languageButton,
                language === code && { backgroundColor: palette.card, borderColor: palette.primary },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
                {code === "en" ? "EN" : code === "si" ? "සිං" : "தமி"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Toggle theme")}
          onPress={onToggleTheme}
          style={[styles.themeButton, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Ionicons name={theme === "dark" ? "sunny-outline" : "moon-outline"} size={17} color={palette.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { backgroundColor: palette.background }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          {canCancel && onCancel ? (
            <Pressable onPress={onCancel} style={{ alignSelf: "flex-end", marginBottom: 8 }}>
              <Text style={{ color: palette.primary, fontWeight: "600", fontSize: 13 }}>{t("Cancel")}</Text>
            </Pressable>
          ) : null}
          <Text style={[styles.title, { color: palette.text }]}>{t("Set up your business")}</Text>
          <Text style={{ color: palette.muted, fontSize: 13, marginBottom: 16 }}>
            {t("Create a business profile under your owner account.")}
          </Text>

          {error ? (
            <Text style={{ color: palette.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>
          ) : null}

          <TextInput
            placeholder={t("Business name (e.g., Lanka Mart)")}
            placeholderTextColor={palette.muted}
            value={name}
            onChangeText={setName}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />

          <Text style={[styles.label, { color: palette.text }]}>{t("Business type")}</Text>
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: typeMenuOpen }}
              onPress={() => setTypeMenuOpen((open) => !open)}
              style={[styles.dropdownTrigger, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                {translateMobileText(language, bizType)}
              </Text>
              <Ionicons name={typeMenuOpen ? "chevron-up" : "chevron-down"} size={17} color={palette.muted} />
            </Pressable>
            {typeMenuOpen ? (
              <View style={[styles.dropdownMenu, { backgroundColor: palette.card, borderColor: palette.border }]}>
                {BUSINESS_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    onPress={() => {
                      setBizType(type);
                      setTypeMenuOpen(false);
                    }}
                    style={[styles.dropdownOption, bizType === type && { backgroundColor: palette.accent }]} 
                  >
                    <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>{translateMobileText(language, type)}</Text>
                    {bizType === type ? <Ionicons name="checkmark" size={17} color={palette.primary} /> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {bizType === "Other Small Business" ? (
            <TextInput
              placeholder={t("Custom business type (optional)")}
              placeholderTextColor={palette.muted}
              value={customBizType}
              onChangeText={setCustomBizType}
              style={[styles.input, { borderColor: palette.border, color: palette.text }]}
            />
          ) : null}

          <Text style={[styles.label, { color: palette.text }]}>{t("Currency")}</Text>
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: currencyMenuOpen }}
              onPress={() => setCurrencyMenuOpen((open) => !open)}
              style={[styles.dropdownTrigger, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                {currency} — {translateMobileText(language, SUPPORTED_CURRENCIES.find((item) => item.code === currency)?.label ?? currency)}
              </Text>
              <Ionicons name={currencyMenuOpen ? "chevron-up" : "chevron-down"} size={17} color={palette.muted} />
            </Pressable>
            {currencyMenuOpen ? (
              <View style={[styles.dropdownMenu, { backgroundColor: palette.card, borderColor: palette.border }]}>
                {SUPPORTED_CURRENCIES.map((item) => (
                  <Pressable
                    key={item.code}
                    onPress={() => {
                      setCurrency(item.code);
                      setCurrencyMenuOpen(false);
                    }}
                    style={[styles.dropdownOption, currency === item.code && { backgroundColor: palette.accent }]}
                  >
                    <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                      {item.code} — {translateMobileText(language, item.label)}
                    </Text>
                    {currency === item.code ? <Ionicons name="checkmark" size={17} color={palette.primary} /> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <Pressable
            disabled={loading}
            onPress={() => void handleCreate()}
            style={[styles.button, { backgroundColor: palette.primary }]}
          >
            {loading ? (
              <ActivityIndicator color={palette.primaryText} />
            ) : (
              <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 15 }}>
                {t("Continue")}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 22 },
  preferenceRow: { position: "absolute", top: 12, right: 16, flexDirection: "row", alignItems: "center", gap: 6 },
  languageRow: { flexDirection: "row", borderRadius: 12, borderWidth: 1, padding: 3, gap: 3 },
  languageButton: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, marginBottom: 14, fontSize: 14 },
  label: { fontSize: 12, fontWeight: "700", marginBottom: 8 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  button: { height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 6 },
  themeButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dropdownTrigger: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, marginBottom: 14, flexDirection: "row", alignItems: "center" },
  dropdownMenu: { borderRadius: 12, borderWidth: 1, marginBottom: 14, zIndex: 10 },
  dropdownOption: { paddingVertical: 10, paddingHorizontal: 14, flexDirection: "row", alignItems: "center" },
});
