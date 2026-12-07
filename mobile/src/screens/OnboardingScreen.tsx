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
import type { AppLanguage } from "@bizmate/shared";
import { BUSINESS_TYPES, SUPPORTED_CURRENCIES, type Business } from "@bizmate/shared";
import { api } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

export function OnboardingScreen({
  palette,
  language,
  token,
  canCancel,
  onChangeLanguage,
  onCreated,
  onCancel,
}: {
  palette: MobilePalette;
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
  const [currency, setCurrency] = React.useState("LKR");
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
      const created = await api.createBusiness(token, {
        business_name: name.trim(),
        business_type: bizType,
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
        <View style={[styles.languageRow, { backgroundColor: palette.secondary }]}>
          {(["en", "si", "ta"] as const).map((code) => (
            <Pressable
              key={code}
              onPress={() => onChangeLanguage(code)}
              style={[
                styles.languageButton,
                language === code && { backgroundColor: palette.card },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
                {code === "en" ? "EN" : code === "si" ? "සිං" : "தமி"}
              </Text>
            </Pressable>
          ))}
        </View>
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
        <View style={styles.chipWrap}>
          {BUSINESS_TYPES.slice(0, 6).map((t) => (
            <Pressable
              key={t}
              onPress={() => setBizType(t)}
              style={[
                styles.chip,
                {
                  borderColor: bizType === t ? palette.primary : palette.border,
                  backgroundColor: bizType === t ? palette.accent : palette.secondary,
                },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "600" }}>{translateMobileText(language, t)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: palette.text }]}>{t("Currency")}</Text>
        <View style={styles.chipWrap}>
          {SUPPORTED_CURRENCIES.slice(0, 4).map((c) => (
            <Pressable
              key={c.code}
              onPress={() => setCurrency(c.code)}
              style={[
                styles.chip,
                {
                  borderColor: currency === c.code ? palette.primary : palette.border,
                  backgroundColor: currency === c.code ? palette.accent : palette.secondary,
                },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>{c.code}</Text>
            </Pressable>
          ))}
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
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 22 },
  languageRow: { flexDirection: "row", borderRadius: 12, padding: 4, marginBottom: 14, gap: 4 },
  languageButton: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, marginBottom: 14, fontSize: 14 },
  label: { fontSize: 12, fontWeight: "700", marginBottom: 8 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  button: { height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 6 },
});
