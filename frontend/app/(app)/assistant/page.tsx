"use client";

import * as React from "react";
import { Bot, Loader2, Send, User } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED_QUESTIONS = [
  "How much did I sell today?",
  "What are my total expenses this month?",
  "What is my operating result?",
  "What is my biggest expense category?",
  "Show my recent transactions.",
];

export default function AssistantPage() {
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am BizMate AI Assistant. Once Day 4 connects my verified calculation tools, I will answer questions directly from your confirmed Supabase records.",
    },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const nextIdRef = React.useRef(1);

  function sendMessage(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userId = `user-${nextIdRef.current++}`;
    const assistantId = `assistant-${nextIdRef.current++}`;

    const userMsg: ChatMessage = {
      id: userId,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    setTimeout(() => {
      const reply: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content:
          "Day 1 UI shell: I do not invent financial numbers. Real database answers via approved backend functions will be enabled on Day 4.",
      };
      setMessages((prev) => [...prev, reply]);
      setLoading(false);
    }, 300);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            AI Business Assistant
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Ask questions about your sales, expenses, and operating result.
          </p>
        </div>
        <Badge variant="default">Verified Tools Only</Badge>
      </div>

      <Alert variant="default">
        <span className="font-medium">Day 1 Shell:</span>{" "}
        The assistant will connect to approved backend calculation tools on Day 4 and will never run arbitrary SQL or invent figures.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Session Chat</CardTitle>
          <CardDescription>Select a suggested question or type your own.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 max-h-96 overflow-y-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <Bot className="h-4 w-4" />
                  </span>
                ) : null}
                <div
                  className={`max-w-lg rounded-xl px-3.5 py-2.5 text-sm ${
                    msg.role === "user"
                      ? "bg-emerald-600 text-white"
                      : "border border-neutral-200 bg-white text-neutral-800"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "user" ? (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-neutral-700">
                    <User className="h-4 w-4" />
                  </span>
                ) : null}
              </div>
            ))}
            {loading ? (
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                <span>Checking response...</span>
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your sales, expenses, or categories..."
            />
            <Button type="submit" disabled={loading || !input.trim()}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
