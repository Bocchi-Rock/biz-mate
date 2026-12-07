import * as React from "react";
import {
  ActivityIndicator,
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
import type { AppLanguage, AssistantChatTurn } from "@bizmate/shared";
import { api } from "../lib/api";
import { translateMobileText } from "../lib/i18n";
import type { MobilePalette } from "../lib/theme";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  insights?: string[];
}

const SUGGESTED_QUESTIONS = [
  "What were my total sales this month?",
  "How much did I spend on stock purchases?",
  "What is my operating result?",
  "Show my recent transactions",
];

export function AssistantScreen({
  palette,
  businessId,
  businessName,
  currency,
  token,
  language,
}: {
  palette: MobilePalette;
  businessId: string;
  businessName: string;
  currency: string;
  token: string;
  language: AppLanguage;
}) {
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateMobileText(language, source, values);
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      content: t("Hello! Ask me anything about {business}'s confirmed {currency} sales, expenses, or operating result.", {
        business: businessName,
        currency,
      }),
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const idRef = React.useRef(1);

  React.useEffect(() => {
    setMessages((previous) =>
      previous.map((message) =>
        message.id === "welcome"
          ? {
              ...message,
              content: translateMobileText(
                language,
                "Hello! Ask me anything about {business}'s confirmed {currency} sales, expenses, or operating result.",
                { business: businessName, currency }
              ),
            }
          : message
      )
    );
  }, [businessName, currency, language]);

  async function sendMessage(question: string) {
    const trimmed = question.trim();
    if (trimmed.length < 2 || loading) return;
    setError(null);
    const prior: AssistantChatTurn[] = messages
      .filter((message) => message.id !== "welcome")
      .slice(-8)
      .map((message) => ({ role: message.role, content: message.content }));
    setMessages((previous) => [
      ...previous,
      { id: `u-${idRef.current++}`, role: "user", content: trimmed },
    ]);
    setInput("");
    setLoading(true);
    try {
      const response = await api.askAssistant(businessId, token, trimmed, prior, language);
      setMessages((previous) => [
        ...previous,
        {
          id: `a-${idRef.current++}`,
          role: "assistant",
          content: response.answer,
          toolsUsed: response.tools_used.map((tool) => tool.tool_name),
          insights: response.insights,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Assistant request failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.alert, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
          <Ionicons name="shield-checkmark-outline" size={17} color={palette.primary} />
          <Text style={{ color: palette.accentText, fontSize: 11, flex: 1 }}>
            {t("BizMate AI Assistant uses only 5 approved backend calculation tools and never runs arbitrary SQL or modifies your financial records.")}
          </Text>
        </View>

        {error ? (
          <View style={[styles.errorBox, { borderColor: palette.danger }]}>
            <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.title, { color: palette.text }]}>{t("Business Brain Chat")}</Text>
          <Text style={[styles.subtitle, { color: palette.muted }]}>
            {t("Click a suggested question or ask something about {business}.", { business: businessName })}
          </Text>
          <View style={styles.suggestions}>
            {SUGGESTED_QUESTIONS.map((question) => (
              <Pressable
                key={question}
                disabled={loading}
                onPress={() => void sendMessage(t(question))}
                style={[styles.suggestion, { backgroundColor: palette.secondary, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontSize: 10, fontWeight: "600" }}>{t(question)}</Text>
              </Pressable>
            ))}
          </View>

          <View style={[styles.messageList, { backgroundColor: palette.secondary, borderColor: palette.border }]}>
            {messages.map((message) => (
              <View
                key={message.id}
                style={[
                  styles.messageRow,
                  { justifyContent: message.role === "user" ? "flex-end" : "flex-start" },
                ]}
              >
                {message.role === "assistant" ? (
                  <View style={[styles.avatar, { backgroundColor: palette.accent }]}>
                    <Ionicons name="sparkles-outline" size={14} color={palette.primary} />
                  </View>
                ) : null}
                <View style={styles.messageContent}>
                  <View
                    style={[
                      styles.bubble,
                      {
                        backgroundColor: message.role === "user" ? palette.primary : palette.card,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Text style={{ color: message.role === "user" ? palette.primaryText : palette.text, fontSize: 13 }}>
                      {message.content}
                    </Text>
                  </View>
                  {__DEV__ && message.toolsUsed?.length ? (
                    <View style={styles.toolRow}>
                      <Text style={{ color: palette.muted, fontSize: 9 }}>{t("Verified tools:")}</Text>
                      {message.toolsUsed.map((tool, index) => (
                        <Text key={`${tool}-${index}`} style={[styles.toolBadge, { color: palette.muted, backgroundColor: palette.secondary }]}>
                          {tool}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {message.insights?.length ? (
                    <View style={[styles.insightBox, { backgroundColor: palette.accent, borderColor: palette.primary }]}>
                      <View style={styles.insightHeading}>
                        <Ionicons name="bulb-outline" size={13} color={palette.primary} />
                        <Text style={{ color: palette.accentText, fontSize: 10, fontWeight: "700" }}>
                          {t("Verified Insights")}
                        </Text>
                      </View>
                      {message.insights.map((insight, index) => (
                        <Text key={index} style={{ color: palette.accentText, fontSize: 10, marginTop: 3 }}>
                          - {insight}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
                {message.role === "user" ? (
                  <View style={[styles.avatar, { backgroundColor: palette.border }]}>
                    <Ionicons name="person-outline" size={14} color={palette.text} />
                  </View>
                ) : null}
              </View>
            ))}
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={palette.primary} />
                <Text style={{ color: palette.muted, fontSize: 10 }}>{t("Calculating verified results with Business Brain...")}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bar, { borderTopColor: palette.border, backgroundColor: palette.card }]}>
        <TextInput
          placeholder={t("Ask about your sales, expenses, or categories...")}
          placeholderTextColor={palette.muted}
          value={input}
          onChangeText={setInput}
          editable={!loading}
          style={[styles.input, { borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={loading || input.trim().length < 2}
          onPress={() => void sendMessage(input)}
          style={[styles.sendBtn, { backgroundColor: palette.primary, opacity: loading || input.trim().length < 2 ? 0.5 : 1 }]}
        >
          <Ionicons name="send" size={15} color={palette.primaryText} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12 },
  alert: { borderWidth: 1, borderRadius: 12, padding: 11, flexDirection: "row", alignItems: "flex-start", gap: 8 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 10 },
  card: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 8 },
  title: { fontSize: 15, fontWeight: "700" },
  subtitle: { fontSize: 11 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 3 },
  suggestion: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 7 },
  messageList: { maxHeight: 390, borderWidth: 1, borderRadius: 13, padding: 10, gap: 10 },
  messageRow: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
  avatar: { width: 25, height: 25, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  messageContent: { maxWidth: "82%", gap: 5 },
  bubble: { borderWidth: 1, borderRadius: 12, padding: 10 },
  toolRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  toolBadge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 3, fontSize: 8 },
  insightBox: { borderWidth: 1, borderRadius: 9, padding: 8 },
  insightHeading: { flexDirection: "row", alignItems: "center", gap: 4 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  bar: { flexDirection: "row", gap: 8, padding: 11, borderTopWidth: 1, alignItems: "center" },
  input: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, fontSize: 13 },
  sendBtn: { height: 42, width: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
});
