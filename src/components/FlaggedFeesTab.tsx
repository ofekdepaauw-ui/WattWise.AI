"use client";

import { useState } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import VisualEvidenceOverlay, { type EvidenceBox } from "@/components/VisualEvidenceOverlay";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface FlaggedFeesTabProps {
  result: AnalysisResult;
  billPreviewUrl?: string | null;
  excludedFees: string[];
  onToggleFee: (label: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onOpenSimulator: () => void;
  darkMode: boolean;
  cardClass: string;
  uiLang: UiLang;
}

const CATEGORY_COLORS: Record<string, string> = {
  energy: "bg-[#053b2c]",
  delivery: "bg-teal-600",
  surcharge: "bg-rose-500",
  tax: "bg-amber-500",
};

export default function FlaggedFeesTab({
  result,
  billPreviewUrl,
  excludedFees,
  onToggleFee,
  onSelectAll,
  onClearAll,
  onOpenSimulator,
  darkMode,
  cardClass,
  uiLang,
}: FlaggedFeesTabProps) {
  const t = TRANSLATIONS[uiLang].fees;
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const sym = result.currency || "$";
  const ArrowIcon = uiLang === "he" ? ArrowLeft : ArrowRight;

  const totalSum = Math.max(
    1,
    result.bill.lineItems.reduce((s, i) => s + i.amount, 0)
  );

  const categoryTotals = (["energy", "delivery", "surcharge", "tax"] as const).map(
    (cat) => {
      const amount = result.bill.lineItems
        .filter((i) => i.category === cat)
        .reduce((s, i) => s + i.amount, 0);
      return {
        category: cat,
        amount,
        pct: Math.round((amount / totalSum) * 100),
      };
    }
  );

  const evidenceBoxes: EvidenceBox[] = result.bill.lineItems
    .filter(
      (item): item is typeof item & { bbox: [number, number, number, number] } =>
        Boolean(item.bbox)
    )
    .map((item) => ({
      label: item.label,
      amount: `${sym}${item.amount.toFixed(2)}`,
      bbox: item.bbox,
      variant:
        item.disputable && !excludedFees.includes(item.label)
          ? "danger"
          : "ok",
    }));

  const hasDisputable = result.bill.lineItems.some((i) => i.disputable);
  const showSidePreview = Boolean(billPreviewUrl && evidenceBoxes.length > 0);

  return (
    <section className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{t.title}</h2>
          <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
            {t.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasDisputable && (
            <>
              <button
                type="button"
                onClick={onSelectAll}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  darkMode
                    ? "border-zinc-700 hover:border-emerald-500"
                    : "border-zinc-300 hover:border-emerald-600"
                }`}
              >
                {t.selectAll}
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  darkMode
                    ? "border-zinc-700 hover:border-rose-500"
                    : "border-zinc-300 hover:border-rose-500"
                }`}
              >
                {t.clearAll}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onOpenSimulator}
            className="flex items-center gap-1 text-xs font-bold text-teal-600 hover:underline"
          >
            {t.openSimulator} <ArrowIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Category Share Stacked Bar */}
      <div
        className={`mb-6 rounded-xl border p-4 ${
          darkMode ? "border-zinc-800 bg-zinc-950/60" : "border-zinc-200 bg-stone-50"
        }`}
      >
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-70">
          <span>{t.breakdownTitle}</span>
          <span dir="ltr" className="font-mono">
            {sym}
            {totalSum.toFixed(2)}
          </span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-500/15">
          {categoryTotals
            .filter((c) => c.amount > 0)
            .map((c) => (
              <div
                key={c.category}
                style={{ width: `${Math.max(2, c.pct)}%` }}
                className={`${CATEGORY_COLORS[c.category]} transition-all`}
                title={`${t.categories[c.category]}: ${sym}${c.amount.toFixed(2)} (${c.pct}%)`}
              />
            ))}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px]">
          {categoryTotals.map((c) => (
            <span key={c.category} className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${CATEGORY_COLORS[c.category]}`}
              />
              <span className="opacity-75">{t.categories[c.category]}</span>
              <span dir="ltr" className="font-mono font-bold">
                {sym}
                {c.amount.toFixed(2)} ({c.pct}%)
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className={`grid gap-6 ${showSidePreview ? "lg:grid-cols-12" : ""}`}>
        <div
          className={`grid gap-3 ${
            showSidePreview ? "lg:col-span-7" : "md:grid-cols-2"
          }`}
        >
          {result.bill.lineItems.map((item, idx) => {
            const isExcluded = excludedFees.includes(item.label);
            const isFocused = activeLabel === item.label;
            const annualCost = Math.round(item.amount * 12);

            return (
              <div
                key={item.label}
                onMouseEnter={() => setActiveLabel(item.label)}
                onMouseLeave={() => setActiveLabel(null)}
                onClick={() => {
                  setActiveLabel(item.label);
                  if (item.disputable) onToggleFee(item.label);
                }}
                className={`rounded-xl border p-4 transition ${
                  item.disputable ? "cursor-pointer" : ""
                } ${
                  isFocused ? "ring-2 ring-teal-500/45" : ""
                } ${
                  item.disputable && !isExcluded
                    ? darkMode
                      ? "border-rose-500/50 bg-rose-950/25"
                      : "border-rose-200 bg-rose-50/75"
                    : darkMode
                    ? "border-zinc-800 bg-zinc-950/70"
                    : "border-zinc-200 bg-stone-50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {item.disputable && (
                      <input
                        type="checkbox"
                        checked={!isExcluded}
                        onChange={() => onToggleFee(item.label)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Include ${item.label} in dispute`}
                        className="mt-1 h-4 w-4 cursor-pointer accent-emerald-600"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.bbox && (
                          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#053b2c] text-[9px] font-black text-emerald-200">
                            {idx + 1}
                          </span>
                        )}
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.disputable && !isExcluded
                              ? "bg-rose-600 text-white"
                              : darkMode
                              ? "bg-zinc-800 text-zinc-300"
                              : "bg-zinc-200 text-zinc-700"
                          }`}
                        >
                          {item.disputable
                            ? isExcluded
                              ? t.excludedBadge
                              : t.flaggedBadge
                            : t.categories[item.category]}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold leading-snug">
                        {item.label}
                      </h3>
                    </div>
                  </div>
                  <div dir="ltr" className="shrink-0 text-end">
                    <div className="font-mono text-lg font-black tabular-nums">
                      {sym}
                      {item.amount.toFixed(2)}
                    </div>
                    <div className="font-mono text-[10px] opacity-65">
                      {sym}
                      {annualCost}
                      {t.perYearSuffix}
                    </div>
                  </div>
                </div>
                {item.note && (
                  <p className="mt-2 text-xs leading-relaxed opacity-75">
                    {item.note}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {showSidePreview && billPreviewUrl && (
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <VisualEvidenceOverlay
                imageUrl={billPreviewUrl}
                alt="Electricity bill with highlighted line items"
                boxes={evidenceBoxes}
                maxHeightClass="max-h-[480px]"
                darkMode={darkMode}
                activeLabel={activeLabel}
                onSelectBox={(lbl) => setActiveLabel(lbl)}
                uiLang={uiLang}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
