import * as React from "react";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import type { AppLanguage, Business } from "@bizmate/shared";
import { api } from "./src/lib/api";
import { getSupabaseClient, isSupabaseConfigured } from "./src/lib/supabase";
import { PALETTES, type ThemeMode } from "./src/lib/theme";
import { AuthScreen } from "./src/screens/AuthScreen";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { TransactionsScreen } from "./src/screens/TransactionsScreen";
import { CaptureScreen } from "./src/screens/CaptureScreen";
import { AssistantScreen } from "./src/screens/AssistantScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";

type TabKey = "dashboard" | "transactions" | "capture" | "assistant" | "settings";

const ACTIVE_BIZ_KEY = "bizmate_active_business_id";

export default function App() {
  const systemScheme = useColorScheme();
  const [theme, setTheme] = React.useState<ThemeMode>(systemScheme === "dark" ? "dark" : "light");
  const [language, setLanguage] = React.useState<AppLanguage>("en");
  const [booting, setBooting] = React.useState(true);
  const [token, setToken] = React.useState<string | null>(null);
  const [businesses, setBusinesses] = React.useState<Business[]>([]);
  const [activeBusinessId, setActiveBusinessId] = React.useState<string>("");
  const [creatingBusiness, setCreatingBusiness] = React.useState(false);
  const [tab, setTab] = React.useState<TabKey>("dashboard");

  const palette = PALETTES[theme];

  const loadWorkspace = React.useCallback(async (preferredId?: string) => {
    if (!isSupabaseConfigured) {
      setBooting(false);
      return;
    }
    try {
      const {
        data: { session },
      } = await getSupabaseClient().auth.getSession();
      if (!session?.access_token) {
        setToken(null);
        setBusinesses([]);
        return;
      }
      setToken(session.access_token);
      const list = await api.listBusinesses(session.access_token);
      setBusinesses(list);
      const saved = preferredId ?? (await SecureStore.getItemAsync(ACTIVE_BIZ_KEY));
      const resolved = list.find((b) => b.id === saved) ?? list[0];
      if (resolved) {
        setActiveBusinessId(resolved.id);
        await SecureStore.setItemAsync(ACTIVE_BIZ_KEY, resolved.id);
      }
    } catch {
      setToken(null);
    } finally {
      setBooting(false);
    }
  }, []);

  React.useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleSignOut() {
    if (isSupabaseConfigured) {
      await getSupabaseClient().auth.signOut();
    }
    setToken(null);
    setBusinesses([]);
    setCreatingBusiness(false);
  }

  if (booting) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator color={palette.primary} size="large" />
      </SafeAreaView>
    );
  }

  if (!token) {
    return (
      <>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        <AuthScreen
          palette={palette}
          language={language}
          onChangeLanguage={setLanguage}
          onAuthenticated={() => void loadWorkspace()}
        />
      </>
    );
  }

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) ?? businesses[0];

  if (!activeBusiness || creatingBusiness) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        <OnboardingScreen
          palette={palette}
          token={token}
          canCancel={businesses.length > 0}
          onCancel={() => setCreatingBusiness(false)}
          onCreated={(created) => {
            setCreatingBusiness(false);
            void loadWorkspace(created.id);
          }}
        />
      </SafeAreaView>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { key: "dashboard", label: "Home", icon: "grid-outline" },
    { key: "transactions", label: "Ledger", icon: "receipt-outline" },
    { key: "capture", label: "Capture", icon: "sparkles-outline" },
    { key: "assistant", label: "Brain", icon: "chatbubble-ellipses-outline" },
    { key: "settings", label: "Settings", icon: "settings-outline" },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <View style={[styles.header, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        <View>
          <Text style={[styles.bizTitle, { color: palette.text }]}>
            {activeBusiness.business_name}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 11 }}>
            {activeBusiness.business_type} · {activeBusiness.currency}
          </Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {tab === "dashboard" ? (
          <DashboardScreen
            palette={palette}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
          />
        ) : null}
        {tab === "transactions" ? (
          <TransactionsScreen
            palette={palette}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
          />
        ) : null}
        {tab === "capture" ? (
          <CaptureScreen
            palette={palette}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
            language={language}
          />
        ) : null}
        {tab === "assistant" ? (
          <AssistantScreen
            palette={palette}
            businessId={activeBusiness.id}
            businessName={activeBusiness.business_name}
            currency={activeBusiness.currency}
            token={token}
            language={language}
          />
        ) : null}
        {tab === "settings" ? (
          <SettingsScreen
            palette={palette}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            language={language}
            onChangeLanguage={setLanguage}
            activeBusiness={activeBusiness}
            businesses={businesses}
            token={token}
            onSelectBusiness={(id) => {
              setActiveBusinessId(id);
              void SecureStore.setItemAsync(ACTIVE_BIZ_KEY, id);
            }}
            onAddBusiness={() => setCreatingBusiness(true)}
            onReload={loadWorkspace}
            onSignOut={() => void handleSignOut()}
          />
        ) : null}
      </View>

      <View style={[styles.tabBar, { backgroundColor: palette.card, borderTopColor: palette.border }]}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={styles.tabBtn}>
              <Ionicons
                name={t.icon}
                size={20}
                color={active ? palette.primary : palette.muted}
              />
              <Text
                style={{
                  fontSize: 10,
                  marginTop: 2,
                  fontWeight: active ? "700" : "500",
                  color: active ? palette.primary : palette.muted,
                }}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  bizTitle: { fontSize: 17, fontWeight: "700" },
  tabBar: { flexDirection: "row", borderTopWidth: 1, paddingVertical: 8 },
  tabBtn: { flex: 1, alignItems: "center", justifyContent: "center" },
});
