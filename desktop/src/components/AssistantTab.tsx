import * as React from "react";
import { Bot, Lightbulb, Loader2, Send, ShieldCheck, User } from "lucide-react";
import type { AppLanguage, AssistantChatTurn } from "@bizmate/shared";
import { api } from "@/lib/api";
import { translateDesktopText } from "@/lib/preferences";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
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
  const t = (source: string, values?: Readonly<Record<string, string | number>>) =>
    translateDesktopText(language, source, values);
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
    setMessages((current) =>
      current.map((message) =>
        message.id === "welcome"
          ? {
              ...message,
              content: translateDesktopText(language, "Hello! Ask me anything about {business}'s confirmed {currency} sales, expenses, or operating result.", {
                business: businessName,
                currency,
              }),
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
          toolsUsed: res.tools_used.map((tool) => tool.tool_name),
          insights: res.insights,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Assistant request failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-accent px-4 py-3 text-xs text-accent-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <span>
          {t("BizMate AI Assistant uses only 5 approved backend calculation tools and never runs arbitrary SQL or modifies your financial records.")}
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-foreground">{t("Business Brain Chat")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Click a suggested question or type your own question about {business}.", { business: businessName })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            "What were my total sales this month?",
            "How much did I spend on stock purchases?",
            "What is my operating result?",
            "Show my recent transactions",
          ].map((question) => (
            <button
              key={question}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(t(question))}
              className="cursor-pointer rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-foreground/85 hover:border-primary/40 hover:bg-accent hover:text-brand disabled:opacity-50"
            >
              {t(question)}
            </button>
          ))}
        </div>
      <div className="max-h-[28rem] space-y-3.5 overflow-y-auto rounded-xl border border-border bg-secondary/40 p-4">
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
              {import.meta.env.DEV && m.toolsUsed?.length ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">{t("Verified tools:")}</span>
                  {m.toolsUsed.map((tool, index) => (
                    <span
                      key={`${tool}-${index}`}
                      className="rounded-full bg-secondary px-2 py-1 font-mono text-[10px] text-muted-foreground"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              ) : null}
              {m.insights && m.insights.length > 0 ? (
                <div className="space-y-1 rounded-xl border border-primary/30 bg-accent/60 p-2.5 text-xs text-accent-foreground">
                  <p className="flex items-center gap-1 font-semibold text-brand">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {t("Verified Insights")}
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
            {t("Calculating verified results...")}
          </div>
        ) : null}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendMessage(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder={t("Ask about your sales, expenses, or categories...")}
          className="h-11 flex-1 rounded-xl border border-input bg-card px-4 text-sm text-foreground outline-none focus:border-ring"
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 2}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {t("Send")}
        </button>
      </form>
      </section>
    </div>
  );
}
