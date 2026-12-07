"use client";

import * as React from "react";
import {
  Bot,
  Lightbulb,
  Loader2,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import { askAssistant } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import type { AssistantChatTurn } from "@/types/database";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  insights?: string[];
}

export function AssistantClient({
  businessId,
  businessName,
  currency,
}: {
  businessId: string;
  businessName: string;
  currency: string;
}) {
  const { language, copy, t } = useT();
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      content: copy.assistant.welcome(businessName, currency),
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const nextIdRef = React.useRef(1);

  async function sendMessage(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userId = `user-${nextIdRef.current++}`;
    const assistantId = `assistant-${nextIdRef.current++}`;

    const priorTurns: AssistantChatTurn[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: ChatMessage = {
      id: userId,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error(t("Your session expired. Please sign in again."));
      }

      const res = await askAssistant(
        businessId,
        session.access_token,
        trimmed,
        priorTurns,
        language
      );

      const reply: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: res.answer,
        toolsUsed: res.tools_used.map((t) => t.tool_name),
        insights: res.insights,
      };
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Unable to get a response from BizMate AI Assistant.")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Alert variant="default" className="flex items-center gap-2.5">
        <ShieldCheck className="h-4 w-4 shrink-0 text-brand" />
        <span>
          {t("BizMate AI Assistant uses only 5 approved backend calculation tools and never runs arbitrary SQL or modifies your financial records.")}
        </span>
      </Alert>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("Business Brain Chat")}</CardTitle>
          <CardDescription>
            {t("Click a suggested question or type your own question about {business}.", { business: businessName })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {copy.assistant.suggestedQuestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium text-foreground/85 hover:border-primary/40 hover:bg-accent hover:text-brand disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-muted/50 p-4 max-h-[28rem] overflow-y-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-brand">
                    <Bot className="h-4 w-4" />
                  </span>
                ) : null}

                <div className="space-y-2 max-w-xl">
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    }`}
                  >
                    {msg.id === "welcome"
                      ? copy.assistant.welcome(businessName, currency)
                      : msg.content}
                  </div>

                  {process.env.NODE_ENV !== "production" &&
                  msg.toolsUsed &&
                  msg.toolsUsed.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">
                        {t("Verified tools:")}
                      </span>
                      {msg.toolsUsed.map((tool, i) => (
                        <Badge
                          key={`${tool}-${i}`}
                          variant="neutral"
                          className="font-mono text-[10px]"
                        >
                          {tool}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {msg.insights && msg.insights.length > 0 ? (
                    <div className="rounded-lg border border-primary/30 bg-accent/60 p-2.5 text-xs text-brand space-y-1">
                      <p className="flex items-center gap-1.5 font-semibold text-brand">
                        <Lightbulb className="h-3.5 w-3.5" />
                        {copy.assistant.verifiedInsights}
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {msg.insights.map((insight, idx) => (
                          <li key={idx}>{insight}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                {msg.role === "user" ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-border text-foreground/85">
                    <User className="h-4 w-4" />
                  </span>
                ) : null}
              </div>
            ))}

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                <span>{t("Calculating verified results with Business Brain...")}</span>
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              placeholder={copy.assistant.placeholder}
            />
            <Button type="submit" disabled={loading || input.trim().length < 2}>
              <Send className="h-4 w-4" />
              {copy.assistant.send}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
