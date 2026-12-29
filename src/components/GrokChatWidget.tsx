"use client";

import {
  Bot,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ToolTrace {
  tool: string;
  resultSummary: string;
}

interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolTrace[];
}

const INITIAL_MESSAGES: ChatItem[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "¡Shalom! Soy el asistente de **Or Israel México** (impulsado por xAI Grok). Puedo explicarte los planes mensuales, consultar tus folios activos, enviarte tu enlace de suscripción o conectarte con el comité para patrocinios.",
  },
];

const QUICK_PROMPTS = [
  "¿Qué planes tienen y cuál es la rifa del mes?",
  "Consultar mis folios de David Levy",
  "Quiero suscribirme a Socio Kéter Premium",
  "Tengo un restaurante kosher y quiero patrocinar",
];

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);
    return (
      <p key={i} className={i > 0 ? "mt-1.5" : ""}>
        {parts.map((part, idx) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={idx} className="font-semibold">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={idx}>{part}</span>
          )
        )}
      </p>
    );
  });
}

export function GrokChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [modeLabel, setModeLabel] = useState<string>("xAI Grok");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userItem: ChatItem = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userItem];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content:
              "Tuve un problema temporal al consultar el servidor. Intenta nuevamente en unos segundos.",
          },
        ]);
        return;
      }

      setModeLabel(
        data.mode === "live" ? `Grok (${data.model})` : "Grok · Sandbox"
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          toolCalls: data.toolCalls,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Error de conexión con el asistente. Intenta de nuevo.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="flex h-[540px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#0B1F3A] to-[#173966] px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#F2C96B]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">
                  Asistente Or Israel
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                  {modeLabel} · Tool Calling
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar asistente"
              className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    msg.role === "user"
                      ? "rounded-br-sm bg-[#0B1F3A] text-white"
                      : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {renderFormattedText(msg.content)}
                </div>

                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1">
                    {msg.toolCalls.map((tc, i) => (
                      <span
                        key={`${tc.tool}-${i}`}
                        title={tc.resultSummary}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600"
                      >
                        <Wrench className="h-2.5 w-2.5 text-[#C6922B]" />
                        <span className="font-mono-code">{tc.tool}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B1F3A]" />
                Consultando herramientas de Or Israel...
              </div>
            )}

            {messages.length <= 2 && !loading && (
              <div className="pt-1">
                <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
                  Preguntas rápidas:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-[#0B1F3A] hover:text-[#0B1F3A]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu duda sobre planes o folios..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0B1F3A] focus:bg-white"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensaje"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1F3A] text-white transition hover:bg-[#14335C] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full bg-[#0B1F3A] px-4 py-3 text-sm font-semibold text-white shadow-xl ring-2 ring-[#D4A039]/40 transition hover:scale-105 hover:bg-[#14335C]"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[#D4A039]/25 text-[#F6D587]">
            <MessageCircle className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span>Asistente IA</span>
          <Sparkles className="h-3.5 w-3.5 text-[#F6D587] transition-transform group-hover:rotate-12" />
        </button>
      )}
    </div>
  );
}
