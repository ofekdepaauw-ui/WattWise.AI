"use client";

import { History, Trash2, TrendingUp, ArrowRight } from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";

export interface SavedAudit {
  id: string;
  savedAt: string;
  result: AnalysisResult;
}

interface BillHistoryPanelProps {
  history: SavedAudit[];
  darkMode: boolean;
  onSelect: (audit: SavedAudit) => void;
  onClear: () => void;
}

export default function BillHistoryPanel({
  history,
  darkMode,
  onSelect,
  onClear,
}: BillHistoryPanelProps) {
  if (history.length === 0) return null;

  const activeCurrency = history[0].result.currency;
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

  // Detect rate creep between the 2 most recent audits ONLY when currencies match
  let rateCreepPct: number | null = null;
  if (
    history.length >= 2 &&
    history[0].result.currency === history[1].result.currency
  ) {
    const latestRate = history[0].result.bill.ratePerKwh;
    const prevRate = history[1].result.bill.ratePerKwh;
    if (prevRate > 0 && latestRate > prevRate) {
      rateCreepPct = Math.round(((latestRate - prevRate) / prevRate) * 100);
    }
  }

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  return (
    <section className={`mt-10 rounded-2xl border p-6 ${cardClass}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold">Saved Audit History</h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              Stored privately in your browser • {history.length} bill
              {history.length > 1 ? "s" : ""} tracked • Total potential savings:{" "}
              <span className="font-bold text-emerald-600">
                {history[0].result.currency}
                {Math.round(totalAnnualFound)}/yr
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
          Clear
        </button>
      </div>

      {rateCreepPct !== null && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <TrendingUp className="h-4 w-4 shrink-0" />
          Rate-Creep Alert: Your latest audited rate/kWh is {rateCreepPct}% higher than your previous saved bill.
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
              className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition ${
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
                  {item.result.bill.period} • Score {item.result.anomalyScore}/100
                </div>
                <div className="mt-1.5 font-mono text-xs font-bold text-emerald-600">
                  Save {sym}
                  {Math.round(item.result.annualSavings)}/yr
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-600" />
            </button>
          );
        })}
      </div>
    </section>
  );
}