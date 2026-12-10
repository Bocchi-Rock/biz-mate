import * as React from "react";
import * as SecureStore from "expo-secure-store";
import { BlurView } from "expo-blur";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  AccessibilityInfo,
  Animated,
  BackHandler,
  Pressable,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { UI_MOTION, type AppLanguage, type Business } from "@bizmate/shared";
import { api } from "./src/lib/api";
import {
  isAppLanguage,
  LANGUAGE_STORAGE_KEY,
  translateMobileText,
} from "./src/lib/i18n";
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
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [creatingBusiness, setCreatingBusiness] = React.useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = React.useState(false);
  const [navigationOpen, setNavigationOpen] = React.useState(false);
  const [tab, setTab] = React.useState<TabKey>("dashboard");
  const [reduceMotion, setReduceMotion] = React.useState(false);
  const screenOpacity = React.useRef(new Animated.Value(1)).current;
  const screenOffset = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  React.useEffect(() => {
    screenOpacity.setValue(0);
    screenOffset.setValue(reduceMotion ? 0 : UI_MOTION.entranceOffsetPx);
    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 1,
        duration: reduceMotion ? 1 : UI_MOTION.entranceDurationMs,
        useNativeDriver: true,
      }),
      Animated.timing(screenOffset, {
        toValue: 0,
        duration: reduceMotion ? 1 : UI_MOTION.entranceDurationMs,
        useNativeDriver: true,
      }),
    ]).start();
  }, [reduceMotion, screenOffset, screenOpacity, tab]);

  const palette = PALETTES[theme];
  const t = React.useCallback(
    (source: string, values?: Readonly<Record<string, string | number>>) =>
      translateMobileText(language, source, values),
    [language]
  );

  React.useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY)
      .then((saved) => {
        if (active && isAppLanguage(saved)) {
          setLanguage(saved);
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to load the saved language preference.", error);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleLanguageChange(nextLanguage: AppLanguage) {
    setLanguage(nextLanguage);
    void SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, nextLanguage).catch(
      (error: unknown) => {
        console.error("Failed to save the language preference.", error);
      }
    );
  }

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
        setEmail("");
        setFullName("");
        return;
      }
      setToken(session.access_token);
      const list = await api.listBusinesses(session.access_token);
      const { data: profile, error: profileError } = await getSupabaseClient()
        .from("profiles")
        .select("full_name")
        .eq("id", session.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      setBusinesses(list);
      setEmail(session.user.email ?? "");
      setFullName(
        profile?.full_name ||
          (typeof session.user.user_metadata?.full_name === "string"
            ? session.user.user_metadata.full_name
            : "")
      );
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

  React.useEffect(() => {
    if (!navigationOpen) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setNavigationOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [navigationOpen]);

  async function handleSignOut() {
    if (isSupabaseConfigured) {
      await getSupabaseClient().auth.signOut();
    }
    setToken(null);
    setBusinesses([]);
    setCreatingBusiness(false);
    setBusinessMenuOpen(false);
  }

  function handleBusinessSwitch(businessId: string) {
    setActiveBusinessId(businessId);
    setBusinessMenuOpen(false);
    void SecureStore.setItemAsync(ACTIVE_BIZ_KEY, businessId);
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
          onChangeLanguage={handleLanguageChange}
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
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          language={language}
          token={token}
          canCancel={businesses.length > 0}
          onChangeLanguage={handleLanguageChange}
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
    { key: "dashboard", label: t("Dashboard"), icon: "grid-outline" },
    { key: "transactions", label: t("Transactions"), icon: "receipt-outline" },
    { key: "capture", label: t("AI Capture"), icon: "sparkles-outline" },
    { key: "assistant", label: t("AI Assistant"), icon: "chatbubble-ellipses-outline" },
    { key: "settings", label: t("Settings"), icon: "settings-outline" },
  ];

  const page = {
    dashboard: {
      title: activeBusiness.business_name,
      description: t("Financial overview in {currency} from confirmed records · {type}", {
        currency: activeBusiness.currency,
        type: t(activeBusiness.business_type),
      }),
    },
    transactions: {
      title: t("Transactions"),
      description: t("Confirmed sales and expenses for {business} ({currency}).", {
        business: activeBusiness.business_name,
        currency: activeBusiness.currency,
      }),
    },
    capture: {
      title: t("Universal AI Capture"),
      description: t("Turn receipt photos or plain-text notes into structured {currency} proposals for {business}.", {
        currency: activeBusiness.currency,
        business: activeBusiness.business_name,
      }),
    },
    assistant: {
      title: t("AI Business Assistant"),
      description: t("Ask questions about {business}'s sales, expenses, and operating result.", {
        business: activeBusiness.business_name,
      }),
    },
    settings: {
      title: t("Settings & Business Profile"),
      description: t("Customize your active business details, owner profile, and multiple businesses."),
    },
  }[tab];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <View style={[styles.header, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(navigationOpen ? "Close navigation menu" : "Open navigation menu")}
          accessibilityState={{ expanded: navigationOpen }}
          onPress={() => setNavigationOpen((open) => !open)}
          style={[styles.menuButton, { borderColor: palette.border }]}
        >
          <Ionicons name={navigationOpen ? "close-outline" : "menu-outline"} size={20} color={palette.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.bizTitle, { color: palette.text }]}>{page.title}</Text>
          <Text style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>
            {page.description}
          </Text>
        </View>
        {tab === "transactions" ? (
          <Pressable onPress={() => setTab("capture")} style={[styles.headerAction, { borderColor: palette.border }]}>
            <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>{t("AI Capture")}</Text>
          </Pressable>
        ) : null}
        {tab === "assistant" ? (
          <Text style={[styles.verifiedBadge, { backgroundColor: palette.primary, color: palette.primaryText }]}>
            {t("Verified Records")}
          </Text>
        ) : null}
      </View>
      <View style={[styles.businessBar, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        <View style={styles.businessSelector}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Active business: {name}. Switch business", {
              name: activeBusiness.business_name,
            })}
            accessibilityState={{ expanded: businessMenuOpen }}
            onPress={() => setBusinessMenuOpen((open) => !open)}
            style={[
              styles.businessTrigger,
              {
                backgroundColor: businessMenuOpen ? palette.accent : palette.background,
                borderColor: businessMenuOpen ? palette.primary : palette.border,
              },
            ]}
          >
            <View style={[styles.businessIcon, { backgroundColor: palette.accent }]}>
              <Ionicons name="business-outline" size={17} color={palette.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
                {activeBusiness.business_name}
              </Text>
              <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>
                {t(activeBusiness.business_type)}
              </Text>
            </View>
            <Text style={[styles.currencyBadge, { color: palette.muted, borderColor: palette.border, backgroundColor: palette.card }]}>
              {activeBusiness.currency}
            </Text>
            <Ionicons
              name={businessMenuOpen ? "chevron-up" : "chevron-down"}
              size={16}
              color={palette.muted}
            />
          </Pressable>
          {businessMenuOpen ? (
            <View style={[styles.businessMenu, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.businessMenuHeading, { color: palette.muted }]}>{t("Your businesses")}</Text>
              <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
                {businesses.map((business) => {
                  const selected = business.id === activeBusiness.id;
                  return (
                    <Pressable
                      key={business.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => handleBusinessSwitch(business.id)}
                      style={[
                        styles.businessOption,
                        { backgroundColor: selected ? palette.accent : "transparent" },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: selected ? palette.accentText : palette.text,
                          fontSize: 12,
                          fontWeight: selected ? "700" : "500",
                        }}
                      >
                        {business.business_name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </View>
      <View style={[styles.preferences, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        <View accessibilityLabel={t("Select language")} style={styles.languageRow}>
          {(["en", "si", "ta"] as const).map((code) => (
            <Pressable
              key={code}
              onPress={() => handleLanguageChange(code)}
              style={[
                styles.languageButton,
                {
                  backgroundColor: language === code ? palette.accent : palette.secondary,
                  borderColor: language === code ? palette.primary : palette.border,
                },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 10, fontWeight: "700" }}>
                {code === "en" ? "EN" : code === "si" ? "සිං" : "தமி"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          style={[styles.headerAction, { borderColor: palette.border }]}
        >
          <Text style={{ color: palette.text, fontSize: 11, fontWeight: "700" }}>
            {theme === "dark" ? t("Light theme") : t("Dark theme")}
          </Text>
        </Pressable>
      </View>

      <Animated.View
        style={{ flex: 1, opacity: screenOpacity, transform: [{ translateY: screenOffset }] }}
      >
        {tab === "dashboard" ? (
          <DashboardScreen
            palette={palette}
            theme={theme}
            language={language}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
            onGoCapture={() => setTab("capture")}
            onGoTransactions={() => setTab("transactions")}
          />
        ) : null}
        {tab === "transactions" ? (
          <TransactionsScreen
            palette={palette}
            language={language}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
            onGoCapture={() => setTab("capture")}
          />
        ) : null}
        {tab === "capture" ? (
          <CaptureScreen
            palette={palette}
            businessId={activeBusiness.id}
            currency={activeBusiness.currency}
            token={token}
            language={language}
            onGoDashboard={() => setTab("dashboard")}
            onGoTransactions={() => setTab("transactions")}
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
            key={activeBusiness.id}
            palette={palette}
            language={language}
            activeBusiness={activeBusiness}
            businesses={businesses}
            token={token}
            email={email}
            initialFullName={fullName}
            onSelectBusiness={(id) => {
              handleBusinessSwitch(id);
            }}
            onReload={loadWorkspace}
            onSignOut={() => void handleSignOut()}
          />
        ) : null}
      </Animated.View>

      <View style={[styles.tabBar, { backgroundColor: palette.card, borderTopColor: palette.border }]}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityLabel={t.label}
              accessibilityState={{ selected: active }}
              onPress={() => setTab(t.key)}
              style={[
                styles.tabBtn,
                { backgroundColor: active ? palette.primary : "transparent" },
              ]}
            >
              <Ionicons
                name={t.icon}
                size={18}
                color={active ? palette.primaryText : palette.muted}
              />
              <Text
                style={{
                  fontSize: 9,
                  marginTop: 2,
                  fontWeight: active ? "700" : "500",
                  color: active ? palette.primaryText : palette.muted,
                }}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {navigationOpen ? (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <BlurView
            intensity={38}
            tint="dark"
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(2, 6, 23, 0.38)" }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Close navigation menu")}
            onPress={() => setNavigationOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView
            style={[
              styles.drawer,
              { backgroundColor: palette.card, borderRightColor: palette.border },
            ]}
          >
            <View style={[styles.drawerHeader, { borderBottomColor: palette.border }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: palette.text, fontSize: 15, fontWeight: "800" }}>BizMate AI</Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11, marginTop: 3 }}>
                  {activeBusiness.business_name}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Close navigation menu")}
                onPress={() => setNavigationOpen(false)}
                style={[styles.menuButton, { borderColor: palette.border }]}
              >
                <Ionicons name="close-outline" size={20} color={palette.text} />
              </Pressable>
            </View>
            <View style={styles.drawerItems}>
              {tabs.map((item) => {
                const active = tab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setTab(item.key);
                      setNavigationOpen(false);
                    }}
                    style={[
                      styles.drawerItem,
                      { backgroundColor: active ? palette.primary : "transparent" },
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={18}
                      color={active ? palette.primaryText : palette.muted}
                    />
                    <Text
                      style={{
                        color: active ? palette.primaryText : palette.text,
                        fontSize: 13,
                        fontWeight: active ? "700" : "600",
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, borderBottomWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 },
  menuButton: { width: 40, height: 40, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  drawer: { position: "absolute", left: 0, top: 0, bottom: 0, width: 288, maxWidth: "86%", borderRightWidth: 1, paddingHorizontal: 20, shadowColor: "#000000", shadowOpacity: 0.24, shadowRadius: 18, shadowOffset: { width: 4, height: 0 }, elevation: 18 },
  drawerHeader: { minHeight: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, borderBottomWidth: 1, paddingBottom: 10 },
  drawerItems: { paddingTop: 14, gap: 6 },
  drawerItem: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, paddingHorizontal: 12 },
  bizTitle: { fontSize: 17, fontWeight: "700" },
  businessBar: { paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: 0, zIndex: 20 },
  businessSelector: { position: "relative", zIndex: 20 },
  businessTrigger: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 8 },
  businessIcon: { width: 31, height: 31, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  currencyBadge: { overflow: "hidden", borderWidth: 1, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 4, fontSize: 9, fontWeight: "700" },
  businessMenu: { position: "absolute", top: 50, left: 0, right: 0, zIndex: 30, elevation: 12, borderWidth: 1, borderRadius: 12, padding: 6, shadowColor: "#000000", shadowOpacity: 0.14, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  businessMenuHeading: { paddingHorizontal: 10, paddingVertical: 8, fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.7 },
  businessOption: { minHeight: 38, justifyContent: "center", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  preferences: { paddingHorizontal: 16, paddingBottom: 9, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1 },
  languageRow: { flexDirection: "row", gap: 5 },
  languageButton: { minWidth: 34, alignItems: "center", borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  headerAction: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  verifiedBadge: { overflow: "hidden", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: "700" },
  tabBar: { flexDirection: "row", borderTopWidth: 1, paddingHorizontal: 4, paddingVertical: 7 },
  tabBtn: { flex: 1, minWidth: 0, minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 12, marginHorizontal: 2, paddingVertical: 5 },
});
