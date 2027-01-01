"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, X, Send, Zap, Loader2 } from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface Message {
  role: "assistant" | "user";
  text: string;
}

interface AskAssistantProps {
  result: AnalysisResult;
  darkMode: boolean;
  uiLang?: UiLang;
}

export default function AskAssistant({
  result,
  darkMode,
  uiLang = "en",
}: AskAssistantProps) {
  const t = TRANSLATIONS[uiLang].assistant;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: `${t.welcomePrefix} ${result.bill.provider} ${t.welcomeSuffix}`,
    },
  ]);

  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  const starters =
    result.meterCrossCheck?.status === "overbilled"
      ? [t.meterStarter, ...t.starters.slice(0, 2)]
      : t.starters;

  function handleScroll() {
    const el = scrollBoxRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 48;
  }

  useEffect(() => {
    if (open && shouldAutoScrollRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, open]);

  async function ask(question: string) {
    const trimmed = question.trim();
    if (!trimmed || sending) return;

    shouldAutoScrollRef.current = true;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          context: {
            provider: result.bill.provider,
            currency: result.currency,
            totalAmount: result.bill.totalAmount,
            kwhUsed: result.bill.kwhUsed,
            ratePerKwh: result.bill.ratePerKwh,
            anomalyScore: result.anomalyScore,
            disputableTotal: result.disputableTotal,
            annualSavings: result.annualSavings,
            recommendedPlan: result.bill.recommendedPlanName,
            lineItems: result.bill.lineItems,
            meterCrossCheck: result.meterCrossCheck,
            verification: {
              status: result.verification.status,
              confidenceScore: result.verification.confidenceScore,
              deltaAmount: result.verification.deltaAmount,
            },
            liveMarketBenchmark: result.liveMarketBenchmark,
            tavilySources: result.tavilySources,
            driftAlert: result.driftAlert,
          },
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            data.answer ||
            data.error ||
            "Sorry, I couldn't answer that right now.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Connection error—please try again." },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={`fixed bottom-5 z-40 ${
        uiLang === "he" ? "left-5" : "right-5"
      }`}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            className={`mb-3 flex h-[450px] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border shadow-[0_20px_50px_rgba(0,0,0,0.3)] ${
              darkMode
                ? "border-zinc-700/80 bg-[#0f161a] text-zinc-100"
                : "border-zinc-300/80 bg-white text-zinc-900"
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-[#053b2c] px-4 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold leading-none">{t.title}</div>
                  <div className="mt-0.5 text-[10px] text-emerald-200/80">
                    {t.subtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 hover:bg-white/15"
                aria-label={t.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Messages */}
            <div
              ref={scrollBoxRef}
              onScroll={handleScroll}
              className="flex-1 space-y-3 overflow-y-auto p-4 text-sm"
            >
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed shadow-sm ${
                      m.role === "user"
                        ? "bg-[#064e3b] text-white"
                        : darkMode
                        ? "border border-zinc-800 bg-[#172126] text-zinc-100"
                        : "border border-zinc-200 bg-[#f3f5f2] text-zinc-800"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-2 text-xs opacity-65">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
                  {t.checking}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick Starters */}
            <div className="flex flex-wrap gap-1.5 px-3 pb-2">
              {starters.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q)}
                  disabled={sending}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    darkMode
                      ? "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-emerald-500 hover:text-emerald-400"
                      : "border-zinc-200 bg-stone-50 text-zinc-700 hover:border-[#064e3b] hover:text-[#064e3b]"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className={`flex items-center gap-2 border-t p-3 ${
                darkMode ? "border-zinc-800" : "border-zinc-200"
              }`}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.placeholder}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${
                  darkMode
                    ? "border-zinc-700 bg-zinc-900 text-white placeholder:text-zinc-500 focus:border-emerald-500"
                    : "border-zinc-300 bg-stone-50 text-zinc-900 focus:border-[#064e3b]"
                }`}
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#064e3b] text-white transition hover:bg-emerald-700 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Solid Deep-Forest Toggle Pill */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full border border-emerald-700/40 bg-[#053b2c] px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_10px_24px_rgba(5,59,44,0.38)] transition hover:bg-[#064e3b] sm:gap-2 sm:px-5 sm:py-3 sm:text-sm"
      >
        <MessageCircle className="h-4 w-4 text-emerald-300" />
        {open ? t.close : t.askBtn}
      </motion.button>
    </div>
  );
}