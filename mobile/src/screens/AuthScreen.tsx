import * as React from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { isStrongPassword, PASSWORD_REQUIREMENT, type AppLanguage } from "@bizmate/shared";
import { api } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";
import type { MobilePalette } from "../lib/theme";

export function AuthScreen({
  palette,
  language,
  onChangeLanguage,
  onAuthenticated,
}: {
  palette: MobilePalette;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onAuthenticated: () => void;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [mode, setMode] = React.useState<"login" | "register" | "forgot">("login");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [backendDebug, setBackendDebug] = React.useState(false);

  React.useEffect(() => {
    if (mode !== "forgot") return;
    void api.getPasswordResetStatus()
      .then((status) => setBackendDebug(status.debug))
      .catch(() => setBackendDebug(false));
  }, [mode]);

  async function handleSubmit() {
    setError(null);
    setNotice(null);
    if (!isSupabaseConfigured) {
      setError(t("Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env."));
      return;
    }
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setError(t("Please enter your email address."));
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (mode === "forgot") {
        const res = await api.requestPasswordReset(normalized, "bizmate://auth/confirm");
        setNotice(res.message);
        return;
      }
      if (mode === "register") {
        if (!isStrongPassword(password)) {
          setError(t(PASSWORD_REQUIREMENT));
          return;
        }
        if (password !== confirmPassword) {
          setError(t("Passwords do not match."));
          return;
        }
        const res = await api.registerAccount({
          full_name: fullName.trim(),
          email: normalized,
          password,
          redirect_url: "bizmate://auth/confirm",
        });
        if (res.verification_required) {
          setNotice(res.message || t("Verification email sent. Check your inbox."));
          return;
        }
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Authentication failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: palette.background }]}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.brandRow}>
            <Image source={require("../../assets/logo.png")} style={styles.logo} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>BizMate AI</Text>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {t("Smart business record-keeping")}
              </Text>
            </View>
          </View>

          <View style={[styles.langRow, { backgroundColor: palette.secondary }]}>
            {(["en", "si", "ta"] as const).map((code) => (
              <Pressable
                key={code}
                onPress={() => onChangeLanguage(code)}
                style={[
                  styles.langBtn,
                  language === code && { backgroundColor: palette.card },
                ]}
              >
                <Text style={{ color: palette.text, fontWeight: "600", fontSize: 12 }}>
                  {code === "en" ? "EN" : code === "si" ? "සිං" : "தமி"}
                </Text>
              </Pressable>
            ))}
          </View>

          {mode !== "forgot" ? (
            <View style={[styles.tabs, { backgroundColor: palette.secondary }]}>
              <Pressable
                onPress={() => {
                  setMode("login");
                  setError(null);
                }}
                style={[styles.tab, mode === "login" && { backgroundColor: palette.card }]}
              >
                <Text style={{ color: palette.text, fontWeight: "600", fontSize: 13 }}>{t("Sign in")}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode("register");
                  setError(null);
                }}
                style={[styles.tab, mode === "register" && { backgroundColor: palette.card }]}
              >
                <Text style={{ color: palette.text, fontWeight: "600", fontSize: 13 }}>
                  {t("Create account")}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setMode("login")} style={{ marginBottom: 12 }}>
              <Text style={{ color: palette.primary, fontWeight: "600", fontSize: 13 }}>
                {t("← Back to sign in")}
              </Text>
            </Pressable>
          )}

          {error ? (
            <View style={[styles.alert, { borderColor: palette.danger }]}>
              <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>
            </View>
          ) : null}

          {mode === "forgot" && backendDebug ? (
            <View style={[styles.alert, { borderColor: palette.border, backgroundColor: palette.secondary }]}>
              <Text style={{ color: palette.text, fontSize: 13 }}>
                {t("Password reset email delivery is disabled while DEBUG=true. Configure Resend before using this flow.")}
              </Text>
            </View>
          ) : null}

          {notice ? (
            <View style={[styles.alert, { borderColor: palette.primary, backgroundColor: palette.accent }]}>
              <Text style={{ color: palette.accentText, fontSize: 13 }}>{notice}</Text>
            </View>
          ) : null}

          {mode === "register" ? (
            <TextInput
              placeholder={t("Full name")}
              placeholderTextColor={palette.muted}
              value={fullName}
              onChangeText={setFullName}
              style={[styles.input, { borderColor: palette.border, color: palette.text }]}
            />
          ) : null}

          <TextInput
            placeholder={t("Email")}
            placeholderTextColor={palette.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            style={[styles.input, { borderColor: palette.border, color: palette.text }]}
          />

          {mode !== "forgot" ? (
            <>
              <View style={styles.passwordInput}>
                <TextInput
                  placeholder={t("Password")}
                  placeholderTextColor={palette.muted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  style={[
                    styles.input,
                    styles.passwordTextInput,
                    { borderColor: palette.border, color: palette.text },
                  ]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(showPassword ? "Hide password" : "Show password")}
                  onPress={() => setShowPassword((visible) => !visible)}
                  style={styles.passwordReveal}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={19}
                    color={palette.muted}
                  />
                </Pressable>
              </View>
              {mode === "register" ? (
                <Text style={{ color: palette.muted, fontSize: 11, marginBottom: 12 }}>
                  {t(PASSWORD_REQUIREMENT)}
                </Text>
              ) : null}
              {mode === "login" ? (
                <Pressable onPress={() => setMode("forgot")} style={{ alignSelf: "flex-end", marginBottom: 12 }}>
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "600" }}>
                    {t("Forgot password?")}
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : null}

          {mode === "register" ? (
            <View style={styles.passwordInput}>
              <TextInput
                placeholder={t("Password confirmation")}
                placeholderTextColor={palette.muted}
                secureTextEntry={!showConfirmPassword}
                autoComplete="new-password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                style={[
                  styles.input,
                  styles.passwordTextInput,
                  { borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(showConfirmPassword ? "Hide password" : "Show password")}
                onPress={() => setShowConfirmPassword((visible) => !visible)}
                style={styles.passwordReveal}
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                  size={19}
                  color={palette.muted}
                />
              </Pressable>
            </View>
          ) : null}

          <Pressable
            disabled={loading}
            onPress={() => void handleSubmit()}
            style={[styles.button, { backgroundColor: palette.primary, opacity: loading ? 0.6 : 1 }]}
          >
            {loading ? (
              <ActivityIndicator color={palette.primaryText} />
            ) : (
              <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 15 }}>
                {mode === "login"
                  ? t("Sign in")
                  : mode === "register"
                    ? t("Create account")
                    : t("Send reset link")}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 22 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  logo: { width: 44, height: 44, borderRadius: 12 },
  title: { fontSize: 20, fontWeight: "700" },
  sub: { fontSize: 12, marginTop: 2 },
  langRow: { flexDirection: "row", borderRadius: 12, padding: 4, marginBottom: 12, gap: 4 },
  langBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  tabs: { flexDirection: "row", borderRadius: 12, padding: 4, marginBottom: 16, gap: 4 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 8 },
  alert: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12 },
  input: { height: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, marginBottom: 12, fontSize: 14 },
  passwordInput: { position: "relative" },
  passwordTextInput: { paddingRight: 46 },
  passwordReveal: { position: "absolute", right: 12, top: 0, bottom: 12, justifyContent: "center" },
  button: { height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
