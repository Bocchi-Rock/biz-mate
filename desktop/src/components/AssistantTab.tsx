import * as React from "react";
import { Bot, Lightbulb, Loader2, Send, User } from "lucide-react";
import type { AppLanguage, AssistantChatTurn } from "@bizmate/shared";
import { api } from "@/lib/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  insights?: string[];
}

export function AssistantTab({
  businessId,
  businessName,
  currency,
  token,
  language,
}: {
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
      content: `Hello! Ask me anything about ${businessName}'s confirmed ${currency} sales, expenses, or operating result.`,
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const idRef = React.useRef(1);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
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
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      <div className="max-h-[26rem] space-y-3.5 overflow-y-auto rounded-xl border border-border bg-secondary/40 p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-2.5 ${
              m.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {m.role === "assistant" ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-brand">
                <Bot className="h-4 w-4" />
              </span>
            ) : null}
            <div className="max-w-xl space-y-2">
              <div
                className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-line ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                {m.content}
              </div>
              {m.insights && m.insights.length > 0 ? (
                <div className="space-y-1 rounded-xl border border-primary/30 bg-accent/60 p-2.5 text-xs text-accent-foreground">
                  <p className="flex items-center gap-1 font-semibold">
                    <Lightbulb className="h-3.5 w-3.5" />
                    Verified Insights
                  </p>
                  <ul className="list-disc pl-4">
                    {m.insights.map((ins, i) => (
                      <li key={i}>{ins}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            {m.role === "user" ? (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                <User className="h-4 w-4" />
              </span>
            ) : null}
          </div>
        ))}
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
            Calculating verified results...
          </div>
        ) : null}
      </div>

      <form onSubmit={(e) => void handleSend(e)} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Ask about your sales, expenses, or categories..."
          className="h-11 flex-1 rounded-xl border border-input bg-card px-4 text-sm text-foreground outline-none focus:border-ring"
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 2}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Send
        </button>
      </form>
    </div>
  );
}
