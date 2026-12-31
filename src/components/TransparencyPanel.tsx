"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Globe,
  ShieldCheck,
  BarChart3,
  CheckCircle2,
} from "lucide-react";
import InfoTip from "@/components/InfoTip";
import mlStats from "@/lib/mlModelStats.json";
import type { TavilySourceItem, LiveMarketBenchmark } from "@/lib/tavilyMarket";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface TransparencyPanelProps {
  mode: "live" | "demo";
  modelsUsed: string[];
  tavilySources: string[];
  tavilyItems?: TavilySourceItem[];
  liveMarketBenchmark?: LiveMarketBenchmark;
  darkMode: boolean;
  currency?: string;
  uiLang?: UiLang;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    estimatedCostUsd: number;
  };
}

function parseSource(source: string): { title: string; url: string | null; domain: string | null } {
  const match = source.match(/^(.*?)\s*\((https?:\/\/[^)]+)\)\s*$/);
  if (match) {
    let domain: string | null = null;
    try {
      domain = new URL(match[2]).hostname.replace(/^www\./, "");
    } catch {
      domain = null;
    }
    return { title: match[1] || match[2], url: match[2], domain };
  }
  return { title: source, url: null, domain: null };
}

export default function TransparencyPanel({
  mode,
  modelsUsed,
  tavilySources,
  tavilyItems,
  liveMarketBenchmark,
  darkMode,
  currency = "$",
  uiLang = "en",
  tokenUsage,
}: TransparencyPanelProps) {
  const [open, setOpen] = useState(true);
  const t = TRANSLATIONS[uiLang].transparency;

  const hasMeasuredCost = Boolean(tokenUsage && tokenUsage.estimatedCostUsd > 0);
  const totalTokens = tokenUsage
    ? tokenUsage.promptTokens + tokenUsage.completionTokens
    : 0;
  const costLabel = hasMeasuredCost
    ? `$${tokenUsage!.estimatedCostUsd.toFixed(5)} (${totalTokens.toLocaleString()} tok)`
    : mode === "demo"
    ? "$0.00 (Demo Mode)"
    : "~$0.0028 est. / bill";

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  return (
    <section className={`rounded-2xl border p-6 print-avoid-break ${cardClass}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-start"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#064e3b] text-emerald-300">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              {t.title}
              <InfoTip darkMode={darkMode} text={t.tip} />
            </h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              {t.subtitlePrefix} • {costLabel} ({currency})
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 shrink-0 opacity-60" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 opacity-60" />
        )}
      </button>

      {open && (
        <div className="mt-5 space-y-5">
          {/* ML Benchmarks Strip */}
          <div
            className={`rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
            }`}
          >
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-600">
                  <BarChart3 className="h-3.5 w-3.5" /> {t.forecasterR2}
                </div>
                <div className="mt-1 font-mono text-lg font-black tabular-nums">
                  {mlStats.forecaster.r2}
                </div>
                <div className="text-[11px] opacity-65">
                  {t.vsLinear} {mlStats.forecaster.baselineLinearR2}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-600">
                  {t.forecastMae}
                </div>
                <div className="mt-1 font-mono text-lg font-black tabular-nums">
                  ${mlStats.forecaster.mae}
                </div>
                <div className="text-[11px] opacity-65">
                  {t.vsLinear} ${mlStats.forecaster.baselineLinearMae}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                  {t.anomalyPrecision}
                </div>
                <div className="mt-1 font-mono text-lg font-black tabular-nums">
                  {Math.round(mlStats.anomalyDetector.precision * 100)}%
                </div>
                <div className="text-[11px] opacity-65">
                  {mlStats.anomalyDetector.algorithm}*
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  {t.trainingDataset}
                </div>
                <div className="mt-1 font-mono text-lg font-black tabular-nums">
                  {mlStats.trainingSamples.toLocaleString()}
                </div>
                <div className="text-[11px] opacity-65">{t.reproducible}</div>
              </div>
            </div>
            <p className={`mt-3 border-t pt-2.5 text-[11px] leading-relaxed ${darkMode ? "border-zinc-800 text-zinc-400" : "border-zinc-200 text-zinc-600"}`}>
              * {t.honestyNote}
            </p>
          </div>

          {liveMarketBenchmark && liveMarketBenchmark.sourceCount > 0 && (
            <div
              className={`flex flex-wrap items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                liveMarketBenchmark.appliedToSavings
                  ? darkMode
                    ? "border-emerald-700/60 bg-emerald-950/35 text-emerald-200"
                    : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : darkMode
                  ? "border-teal-800/60 bg-teal-950/30 text-teal-200"
                  : "border-teal-200 bg-teal-50 text-teal-900"
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  {liveMarketBenchmark.appliedToSavings
                    ? t.benchmarkApplied
                    : t.liveSourcesHeading}
                </div>
                <p className="opacity-85">{liveMarketBenchmark.benchmarkNote}</p>
              </div>
            </div>
          )}

          {/* Sources + Nebius Models */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-600">
                <Globe className="h-3.5 w-3.5" /> {t.liveSourcesHeading}
              </div>
              <ul className="space-y-2 text-sm">
                {tavilyItems && tavilyItems.length > 0
                  ? tavilyItems.map((item) => (
                      <li
                        key={item.url}
                        className={`rounded-xl border px-3.5 py-2.5 ${
                          darkMode
                            ? "border-zinc-800 bg-zinc-950/70"
                            : "border-zinc-200 bg-stone-50"
                        }`}
                      >
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start justify-between gap-2 font-semibold text-teal-600 hover:underline"
                        >
                          <span className="line-clamp-1">{item.title}</span>
                          <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        </a>
                        <div className="mt-0.5 font-mono text-[10px] font-semibold uppercase opacity-60">
                          {item.domain}
                        </div>
                        {item.snippet && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed opacity-75">
                            {item.snippet}
                          </p>
                        )}
                      </li>
                    ))
                  : tavilySources.map((src) => {
                      const { title, url, domain } = parseSource(src);
                      return (
                        <li
                          key={src}
                          className={`rounded-xl border px-3.5 py-2.5 ${
                            darkMode
                              ? "border-zinc-800 bg-zinc-950/70"
                              : "border-zinc-200 bg-stone-50"
                          }`}
                        >
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 font-medium text-teal-600 hover:underline"
                            >
                              <span className="truncate">{title}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-xs">{title}</span>
                          )}
                          {domain && (
                            <div className="mt-0.5 font-mono text-[10px] opacity-55">
                              {domain}
                            </div>
                          )}
                        </li>
                      );
                    })}
              </ul>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-75">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {t.pipelineHeading}
              </div>
              <ul className="space-y-2">
                {modelsUsed.map((m) => (
                  <li
                    key={m}
                    dir="ltr"
                    className={`rounded-xl border px-3.5 py-2 font-mono text-xs ${
                      darkMode
                        ? "border-zinc-800 bg-zinc-950/70 text-zinc-300"
                        : "border-zinc-200 bg-stone-50 text-zinc-800"
                    }`}
                  >
                    {m}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-600/15 px-2.5 py-1 text-emerald-600">
                  {t.modeLabel}: {mode === "live" ? t.modeLive : t.modeDemo}
                </span>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-600">
                  {t.measuredCostLabel}: {costLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}