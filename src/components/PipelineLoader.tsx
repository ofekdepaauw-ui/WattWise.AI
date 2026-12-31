"use client";

import { motion } from "framer-motion";
import {
  ScanEye,
  Gauge,
  Globe,
  Brain,
  MessageSquareText,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

export interface LiveStepState {
  id: string;
  status: "pending" | "running" | "completed" | "repaired" | "skipped" | "fallback";
  durationMs?: number;
  detail?: string;
}

interface PipelineLoaderProps {
  billLabel: string | null;
  steps: LiveStepState[];
  darkMode: boolean;
  cardClass: string;
  uiLang: UiLang;
}

const STEP_ICONS = [ScanEye, Gauge, Globe, Brain, MessageSquareText];

export default function PipelineLoader({
  billLabel,
  steps,
  darkMode,
  cardClass,
  uiLang,
}: PipelineLoaderProps) {
  const t = TRANSLATIONS[uiLang].loader;
  const doneCount = steps.filter(
    (s) => s.status !== "pending" && s.status !== "running"
  ).length;

  return (
    <motion.section
      key="loader"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className={`mx-auto my-8 max-w-5xl space-y-6 rounded-2xl border p-6 sm:p-8 ${cardClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 text-base font-bold">
            <Loader2 className="h-4.5 w-4.5 animate-spin text-emerald-600" />
            <span>
              {t.auditing} {billLabel || t.yourBill}…
            </span>
          </div>
          <p className={`mt-1 text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
            {t.liveStream}
          </p>
        </div>
        <span className="rounded-full bg-teal-600/15 px-3 py-1 font-mono text-xs font-bold text-teal-600">
          {doneCount} / {t.steps.length} {t.doneSuffix}
        </span>
      </div>

      {/* Live Pipeline Stepper */}
      <div className="grid gap-3 sm:grid-cols-5">
        {t.steps.map((meta, idx) => {
          const Icon = STEP_ICONS[idx] || ScanEye;
          const live = steps.find((s) => s.id === meta.id) || {
            id: meta.id,
            status: "pending" as const,
          };
          const isRunning = live.status === "running";
          const isDone =
            live.status === "completed" || live.status === "repaired";
          const isWarn = live.status === "fallback";
          const isSkip = live.status === "skipped";

          return (
            <motion.div
              key={meta.id}
              animate={{ scale: isRunning ? 1.03 : 1 }}
              transition={{ duration: 0.18 }}
              className={`rounded-xl border p-4 transition ${
                isRunning
                  ? "border-emerald-600 bg-[#053b2c] text-white shadow-sm"
                  : isDone
                  ? darkMode
                    ? "border-emerald-800/80 bg-emerald-950/35 text-emerald-100"
                    : "border-emerald-200 bg-emerald-50 text-emerald-950"
                  : isWarn
                  ? darkMode
                    ? "border-amber-700/60 bg-amber-950/25 text-amber-200"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                  : isSkip
                  ? darkMode
                    ? "border-zinc-700 bg-zinc-900/70 text-zinc-300"
                    : "border-zinc-200 bg-stone-100 text-zinc-600"
                  : darkMode
                  ? "border-zinc-800 bg-zinc-950/60 text-zinc-500"
                  : "border-zinc-200 bg-stone-50 text-zinc-400"
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {isRunning && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />
                )}
                {isDone && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                )}
                {isWarn && (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                )}
              </div>
              <div className="text-xs font-bold leading-snug">{meta.label}</div>
              <div className="mt-0.5 text-[10px] opacity-80">{meta.sub}</div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] font-bold">
                <span>{t.statuses[live.status]}</span>
                {typeof live.durationMs === "number" && (
                  <span>{live.durationMs}ms</span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Layout-preserving Skeleton Preview */}
      <div className="grid gap-3 border-t border-zinc-500/15 pt-5 sm:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-20 animate-pulse rounded-xl ${
              darkMode ? "bg-zinc-800/60" : "bg-stone-200/70"
            }`}
          />
        ))}
      </div>
    </motion.section>
  );
}
