"use client";

import { History, Trash2, TrendingUp, ArrowRight, ArrowLeft } from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

export interface SavedAudit {
  id: string;
  savedAt: string;
  result: AnalysisResult;
}

interface BillHistoryPanelProps {
  history: SavedAudit[];
  darkMode: boolean;
  uiLang?: UiLang;
  onSelect: (audit: SavedAudit) => void;
  onClear: () => void;
}

export default function BillHistoryPanel({
  history,
  darkMode,
  uiLang = "en",
  onSelect,
  onClear,
}: BillHistoryPanelProps) {
  const t = TRANSLATIONS[uiLang].history;
  if (history.length === 0) return null;

  const latest = history[0].result;
  const activeCurrency = latest.currency;
  const seenKeys = new Set<string>();
  const uniqueSameCurrency = history.filter((item) => {
    if (item.result.currency !== activeCurrency) return false;
    const key = `${item.result.bill.provider}|${item.result.bill.period}|${item.result.bill.totalAmount}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const totalAnnualFound = uniqueSameCurrency.reduce(
    (sum, item) => sum + item.result.annualSavings,
    0
  );

  // Compare latest bill against most recent DISTINCT prior bill of the same currency (preferring same provider)
  let rateCreepPct: number | null = null;
  let comparedProvider = "";
  const latestKey = `${latest.bill.provider}|${latest.bill.period}|${latest.bill.totalAmount}`;
  const distinctPriors = history.slice(1).filter((item) => {
    if (item.result.currency !== activeCurrency) return false;
    const key = `${item.result.bill.provider}|${item.result.bill.period}|${item.result.bill.totalAmount}`;
    return key !== latestKey && item.result.bill.ratePerKwh > 0;
  });
  const sameProviderPrior = distinctPriors.find(
    (item) => item.result.bill.provider === latest.bill.provider
  );
  const comparisonTarget = sameProviderPrior || distinctPriors[0];
  if (comparisonTarget) {
    const prevRate = comparisonTarget.result.bill.ratePerKwh;
    if (prevRate > 0 && latest.bill.ratePerKwh > prevRate) {
      rateCreepPct = Math.round(((latest.bill.ratePerKwh - prevRate) / prevRate) * 100);
      comparedProvider = comparisonTarget.result.bill.provider;
    }
  }

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  const ArrowIcon = uiLang === "he" ? ArrowLeft : ArrowRight;

  return (
    <section className={`mt-10 rounded-2xl border p-6 ${cardClass}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold">{t.title}</h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              {t.subtitlePrefix} • {history.length} {t.tracked} • {t.totalSavings}{" "}
              <span className="font-mono font-bold text-emerald-600">
                {activeCurrency}
                {Math.round(totalAnnualFound)}
                {t.perYearSuffix}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClear}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            darkMode
              ? "border-zinc-700 text-zinc-400 hover:border-rose-500 hover:text-rose-400"
              : "border-zinc-200 text-zinc-600 hover:border-rose-500 hover:text-rose-600"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {t.clear}
        </button>
      </div>

      {rateCreepPct !== null && rateCreepPct > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <TrendingUp className="h-4 w-4 shrink-0" />
          <span>
            {t.rateCreepPrefix} {rateCreepPct}% {t.rateCreepMid} ({comparedProvider}){" "}
            {t.rateCreepSuffix}
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {history.slice(0, 6).map((item) => {
          const sym = item.result.currency;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-start transition ${
                darkMode
                  ? "border-zinc-800 bg-zinc-950/70 hover:border-emerald-500"
                  : "border-zinc-200 bg-stone-50 hover:border-emerald-600"
              }`}
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">
                  {item.result.bill.provider}
                </div>
                <div className="mt-0.5 text-[11px] opacity-65">
                  {item.result.bill.period} • {t.scoreLabel}{" "}
                  {item.result.anomalyScore}/100
                </div>
                <div className="mt-1.5 font-mono text-xs font-bold text-emerald-600">
                  {t.savePrefix} {sym}
                  {Math.round(item.result.annualSavings)}
                  {t.perYearSuffix}
                </div>
              </div>
              <ArrowIcon className="h-4 w-4 shrink-0 text-emerald-600" />
            </button>
          );
        })}
      </div>
    </section>
  );
}