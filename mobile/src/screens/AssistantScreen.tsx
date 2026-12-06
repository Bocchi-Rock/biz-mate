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
import type { AppLanguage, AssistantChatTurn } from "@bizmate/shared";
import { api } from "../lib/api";
import type { MobilePalette } from "../lib/theme";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  insights?: string[];
}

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
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      content: `Ask anything about ${businessName}'s confirmed ${currency} sales, expenses, or operating result.`,
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const idRef = React.useRef(1);

  async function handleSend() {
    const trimmed = input.trim();
    if (trimmed.length < 2 || loading) return;
    setError(null);
    const prior: AssistantChatTurn[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [
      ...prev,
      { id: `u-${idRef.current++}`, role: "user", content: trimmed },
    ]);
    setInput("");
    setLoading(true);
    try {
      const res = await api.askAssistant(businessId, token, trimmed, prior, language);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${idRef.current++}`,
          role: "assistant",
          content: res.answer,
          insights: res.insights,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text> : null}
        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              {
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                backgroundColor: m.role === "user" ? palette.primary : palette.card,
                borderColor: palette.border,
                borderWidth: m.role === "user" ? 0 : 1,
              },
            ]}
          >
            <Text
              style={{
                color: m.role === "user" ? palette.primaryText : palette.text,
                fontSize: 14,
              }}
            >
              {m.content}
            </Text>
          </View>
        ))}
        {loading ? <ActivityIndicator color={palette.primary} /> : null}
      </ScrollView>

      <View style={[styles.bar, { borderTopColor: palette.border, backgroundColor: palette.card }]}>
        <TextInput
          placeholder="Ask about sales or expenses..."
          placeholderTextColor={palette.muted}
          value={input}
          onChangeText={setInput}
          style={[styles.input, { borderColor: palette.border, color: palette.text }]}
        />
        <Pressable
          disabled={loading}
          onPress={() => void handleSend()}
          style={[styles.sendBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontWeight: "700", fontSize: 13 }}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 10 },
  bubble: { maxWidth: "85%", borderRadius: 16, padding: 12 },
  bar: { flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, alignItems: "center" },
  input: { flex: 1, height: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 14 },
  sendBtn: { height: 42, borderRadius: 12, paddingHorizontal: 16, justifyContent: "center" },
});
