"use client";

import { AnimatePresence, motion } from "framer-motion";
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
import { EDITORIAL_EASE } from "@/components/motion-primitives";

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
      <AnimatePresence mode="wait">
        {open ? (
          <motion.div
            key="chat-panel"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="flex h-[540px] w-[368px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[26px] border border-[#09172A]/[0.12] bg-[#FAF8F3] shadow-[0_24px_64px_-16px_rgba(9,23,42,0.3)]"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#09172A] px-5 py-4 text-[#FAF8F3]">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D8B76A]/40 bg-white/[0.06] text-[#D8B76A]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-serif-editorial text-base font-medium leading-tight tracking-tight">
                    Asistente Or Israel
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {modeLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar asistente"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              ref={scrollRef}
              className="flex-1 space-y-3.5 overflow-y-auto bg-[#F8F6F1] p-4"
            >
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "rounded-br-sm bg-[#09172A] text-[#FAF8F3]"
                        : "rounded-bl-sm border border-[#09172A]/[0.08] bg-white text-[#1D2A3A]"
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
                          className="inline-flex items-center gap-1 rounded-full border border-[#09172A]/[0.08] bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#5C6675]"
                        >
                          <Wrench className="h-2.5 w-2.5 text-[#9A7426]" />
                          <span className="font-mono-code">{tc.tool}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-[#647080]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9A7426]" />
                  Consultando herramientas de Or Israel...
                </div>
              )}

              {messages.length <= 2 && !loading && (
                <div className="pt-2">
                  <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#808B9A]">
                    Preguntas rápidas
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="rounded-full border border-[#09172A]/[0.1] bg-white px-3 py-1.5 text-left text-[11px] font-medium text-[#2A3748] transition hover:border-[#C49B45] hover:text-[#09172A]"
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
              className="flex items-center gap-2 border-t border-[#09172A]/[0.08] bg-white p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu duda sobre planes o folios..."
                className="flex-1 rounded-full border border-[#09172A]/[0.1] bg-[#F8F6F1] px-4 py-2 text-xs text-[#09172A] outline-none transition placeholder:text-[#808B9A] focus:border-[#09172A]/40 focus:bg-white"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Enviar mensaje"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09172A] text-[#FAF8F3] transition hover:bg-[#132946] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        ) : (
          <motion.button
            key="chat-launcher"
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            onClick={() => setOpen(true)}
            className="group flex items-center gap-2.5 rounded-full border border-[#D8B76A]/35 bg-[#09172A] px-4 py-3 text-[13px] font-medium text-[#FAF8F3] shadow-[0_14px_34px_-10px_rgba(9,23,42,0.45)] transition-colors hover:bg-[#112540]"
          >
            <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-[#D8B76A]/15 text-[#E2C57C]">
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#09172A]" />
            </span>
            <span>Asistente IA</span>
            <Sparkles className="h-3.5 w-3.5 text-[#D8B76A] transition-transform duration-300 group-hover:rotate-12" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
