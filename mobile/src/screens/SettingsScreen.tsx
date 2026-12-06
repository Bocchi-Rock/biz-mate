import * as React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { AppLanguage, Business } from "@bizmate/shared";
import { api } from "../lib/api";
import type { MobilePalette, ThemeMode } from "../lib/theme";

export function SettingsScreen({
  palette,
  theme,
  onToggleTheme,
  language,
  onChangeLanguage,
  activeBusiness,
  businesses,
  token,
  onSelectBusiness,
  onAddBusiness,
  onReload,
  onSignOut,
}: {
  palette: MobilePalette;
  theme: ThemeMode;
  onToggleTheme: () => void;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  activeBusiness: Business;
  businesses: Business[];
  token: string;
  onSelectBusiness: (id: string) => void;
  onAddBusiness: () => void;
  onReload: (preferredId?: string) => Promise<void>;
  onSignOut: () => void;
}) {
  const [name, setName] = React.useState(activeBusiness.business_name);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  async function handleRename() {
    if (!name.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      await api.updateBusiness(activeBusiness.id, token, { business_name: name.trim() });
      setNotice("Business updated.");
      await onReload(activeBusiness.id);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {notice ? <Text style={{ color: palette.primary, fontWeight: "600" }}>{notice}</Text> : null}

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>Active Business</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={[styles.input, { borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={saving}
          onPress={() => void handleRename()}
          style={[styles.btn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontWeight: "700" }}>
            {saving ? "Saving..." : "Save Business Name"}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.heading, { color: palette.text }]}>Your Businesses</Text>
          <Pressable onPress={onAddBusiness}>
            <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 13 }}>+ Add New</Text>
          </Pressable>
        </View>
        {businesses.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => onSelectBusiness(b.id)}
            style={[
              styles.bizRow,
              {
                borderColor: b.id === activeBusiness.id ? palette.primary : palette.border,
                backgroundColor: b.id === activeBusiness.id ? palette.accent : palette.secondary,
              },
            ]}
          >
            <Text style={{ color: palette.text, fontWeight: "700" }}>
              {b.business_name} ({b.currency})
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>Language &amp; Appearance</Text>
        <View style={styles.row}>
          {(["en", "si", "ta"] as const).map((code) => (
            <Pressable
              key={code}
              onPress={() => onChangeLanguage(code)}
              style={[
                styles.chip,
                {
                  flex: 1,
                  borderColor: language === code ? palette.primary : palette.border,
                  backgroundColor: language === code ? palette.accent : palette.secondary,
                },
              ]}
            >
              <Text style={{ color: palette.text, textAlign: "center", fontWeight: "700" }}>
                {code === "en" ? "English" : code === "si" ? "සිංහල" : "தமிழ்"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={onToggleTheme}
          style={[styles.btn, { backgroundColor: palette.secondary, marginTop: 10 }]}
        >
          <Text style={{ color: palette.text, fontWeight: "600" }}>
            Switch to {theme === "dark" ? "Light" : "Dark"} Theme
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={onSignOut}
        style={[styles.btn, { backgroundColor: palette.danger }]}
      >
        <Text style={{ color: "#ffffff", fontWeight: "700" }}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  heading: { fontSize: 15, fontWeight: "700", marginBottom: 10 },
  row: { flexDirection: "row", gap: 8 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  input: { height: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, marginBottom: 10 },
  btn: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bizRow: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 8 },
  chip: { borderWidth: 1, borderRadius: 10, paddingVertical: 8 },
});
