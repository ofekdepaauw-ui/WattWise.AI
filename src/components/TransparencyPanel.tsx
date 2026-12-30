"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Cpu, ExternalLink, Globe, ShieldCheck, BarChart3 } from "lucide-react";
import InfoTip from "@/components/InfoTip";
import mlStats from "@/lib/mlModelStats.json";

interface TransparencyPanelProps {
  mode: "live" | "demo";
  modelsUsed: string[];
  tavilySources: string[];
  darkMode: boolean;
  currency?: string;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    estimatedCostUsd: number;
  };
}

function parseSource(source: string): { title: string; url: string | null } {
  const match = source.match(/^(.*?)\s*\((https?:\/\/[^)]+)\)\s*$/);
  if (match) return { title: match[1] || match[2], url: match[2] };
  return { title: source, url: null };
}

export default function TransparencyPanel({
  mode,
  modelsUsed,
  tavilySources,
  darkMode,
  currency = "$",
  tokenUsage,
}: TransparencyPanelProps) {
  const [open, setOpen] = useState(true);

  const costLabel =
    tokenUsage && tokenUsage.estimatedCostUsd > 0
      ? `$${tokenUsage.estimatedCostUsd.toFixed(5)} measured`
      : "~$0.0028 est. / bill";

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  return (
    <section className={`rounded-2xl border p-6 ${cardClass}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#064e3b] text-emerald-300">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              Sources, ML Benchmarks &amp; Model Transparency
              <InfoTip
                darkMode={darkMode}
                text="Live Tavily rate citations, exact NVIDIA models on Nebius Token Factory, and real scikit-learn training metrics."
              />
            </h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              Auditable AI &amp; ML stack • {costLabel} ({currency} report)
            </p>
          </div>
        </div>
        {open ? <ChevronUp className="h-5 w-5 opacity-60" /> : <ChevronDown className="h-5 w-5 opacity-60" />}
      </button>

      {open && (
        <div className="mt-5 space-y-5">
          {/* ML Benchmarks Strip */}
          <div
            className={`grid gap-3 rounded-xl border p-4 sm:grid-cols-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
            }`}
          >
            <div>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-600">
                <BarChart3 className="h-3.5 w-3.5" /> Forecaster R²
              </div>
              <div className="mt-1 font-mono text-lg font-black">{mlStats.forecaster.r2}</div>
              <div className="text-[10px] opacity-60">
                vs Linear {mlStats.forecaster.baselineLinearR2}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-teal-600">
                Forecast MAE
              </div>
              <div className="mt-1 font-mono text-lg font-black">${mlStats.forecaster.mae}</div>
              <div className="text-[10px] opacity-60">
                vs Linear ${mlStats.forecaster.baselineLinearMae}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                Anomaly Precision
              </div>
              <div className="mt-1 font-mono text-lg font-black">
                {Math.round(mlStats.anomalyDetector.precision * 100)}%
              </div>
              <div className="text-[10px] opacity-60">{mlStats.anomalyDetector.algorithm}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                Training Dataset
              </div>
              <div className="mt-1 font-mono text-lg font-black">
                {mlStats.trainingSamples.toLocaleString()}
              </div>
              <div className="text-[10px] opacity-60">Reproducible (ml/train_model.py)</div>
            </div>
          </div>

          {/* Sources + Nebius Models */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-600">
                <Globe className="h-3.5 w-3.5" /> Live Rate Sources (Tavily)
              </div>
              <ul className="space-y-2 text-sm">
                {tavilySources.map((src) => {
                  const { title, url } = parseSource(src);
                  return (
                    <li
                      key={src}
                      className={`rounded-xl border px-3.5 py-2.5 ${
                        darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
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
                        <span>{title}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-75">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Nebius AI Pipeline
              </div>
              <ul className="space-y-2">
                {modelsUsed.map((m) => (
                  <li
                    key={m}
                    className={`rounded-xl border px-3.5 py-2 font-mono text-xs ${
                      darkMode ? "border-zinc-800 bg-zinc-950/70 text-zinc-300" : "border-zinc-200 bg-stone-50 text-zinc-800"
                    }`}
                  >
                    {m}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-600/15 px-2.5 py-1 text-emerald-600">
                  Mode: {mode === "live" ? "Live Nebius API" : "Smart Demo"}
                </span>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-600">
                  Est. cost: ~$0.0028 / audit
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}