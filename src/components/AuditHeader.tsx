"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Gauge,
  Activity,
  Volume2,
  VolumeX,
  TrendingDown,
  ShieldAlert,
  Receipt,
  TrendingUp,
  Globe,
  Scale,
} from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import InfoTip from "@/components/InfoTip";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface AuditHeaderProps {
  result: AnalysisResult;
  liveMetrics: {
    disputableTotal: number;
    monthlySavings: number;
    annualSavings: number;
  };
  darkMode: boolean;
  cardClass: string;
  uiLang: UiLang;
  speaking: boolean;
  onToggleReadAloud: () => void;
}

export default function AuditHeader({
  result,
  liveMetrics,
  darkMode,
  cardClass,
  uiLang,
  speaking,
  onToggleReadAloud,
}: AuditHeaderProps) {
  const t = TRANSLATIONS[uiLang].audit;
  const [showChecks, setShowChecks] = useState(false);
  const [showTrace, setShowTrace] = useState(false);

  const sym = result.currency || "$";
  const verification = result.verification;
  const trace = result.pipelineTrace ?? [];
  const meterCheck = result.meterCrossCheck;
  const maxStepMs = Math.max(1, ...trace.map((s) => s.durationMs));

  const riskColor =
    result.anomalyLabel === "High"
      ? "text-rose-500"
      : result.anomalyLabel === "Moderate"
      ? "text-amber-500"
      : "text-emerald-500";
  const riskBarColor =
    result.anomalyLabel === "High"
      ? "bg-rose-500"
      : result.anomalyLabel === "Moderate"
      ? "bg-amber-500"
      : "bg-emerald-500";

  const rateGapPct =
    result.bill.ratePerKwh > 0
      ? Math.round(
          ((result.bill.ratePerKwh - result.bill.recommendedRate) /
            result.bill.ratePerKwh) *
            100
        )
      : 0;

  return (
    <section className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-500/20 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold sm:text-2xl">
              {result.bill.provider}
            </h1>
            <span className="rounded-full bg-[#053b2c] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              {result.mode === "live" ? t.modeLive : t.modeDemo}
            </span>
            <span className="rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-600">
              {result.detectedLanguage}
            </span>
            <button
              type="button"
              onClick={() => setShowChecks((v) => !v)}
              aria-expanded={showChecks}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                verification.status === "warning"
                  ? "bg-amber-500/20 text-amber-600 hover:bg-amber-500/30"
                  : "bg-emerald-600/15 text-emerald-600 hover:bg-emerald-600/25"
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              {verification.status === "repaired"
                ? `${t.mathRepaired} • ${verification.confidenceScore}%`
                : verification.status === "verified"
                ? `${t.mathVerified} • ${verification.confidenceScore}%`
                : `${t.mathWarning} • ${verification.confidenceScore}%`}
            </button>
            {meterCheck?.performed && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  meterCheck.status === "overbilled"
                    ? "bg-rose-500/15 text-rose-500"
                    : meterCheck.status === "unreadable"
                    ? "bg-amber-500/20 text-amber-600"
                    : "bg-emerald-600/15 text-emerald-600"
                }`}
              >
                <Gauge className="h-3.5 w-3.5" />
                {meterCheck.status === "overbilled"
                  ? `${t.meterOverbill}: ${meterCheck.discrepancyKwh} kWh`
                  : meterCheck.status === "unreadable"
                  ? t.meterUnreadable
                  : t.meterVerified}
              </span>
            )}
            {result.liveMarketBenchmark &&
              result.liveMarketBenchmark.sourceCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-bold text-teal-600">
                  <Globe className="h-3.5 w-3.5" />
                  {t.liveTavilyPill} ({result.liveMarketBenchmark.sourceCount})
                </span>
              )}
            {trace.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTrace((v) => !v)}
                aria-expanded={showTrace}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold transition ${
                  darkMode
                    ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                    : "bg-stone-100 text-zinc-700 hover:bg-stone-200"
                }`}
              >
                <Activity className="h-3.5 w-3.5 text-teal-600" />
                {t.traceBtn} • {result.totalDurationMs ?? 0}ms
              </button>
            )}
          </div>
          <p className={`mt-1 text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
            {result.bill.period} • {result.bill.kwhUsed} kWh • {t.currentBillLabel}:{" "}
            <span dir="ltr" className="font-mono font-bold">
              {sym}
              {result.bill.totalAmount.toFixed(2)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleReadAloud}
          className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 print:hidden"
        >
          {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {speaking ? t.stopAudio : t.readAloud}
        </button>
      </div>

      {/* Expandable 4-Point Deterministic Verification Checks */}
      {showChecks && (
        <div
          className={`mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4 ${
            darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
          }`}
        >
          {verification.checks.map((chk) => (
            <div key={chk.name} className="text-xs">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span>{chk.name}</span>
                <span className={chk.passed ? "text-emerald-600" : "text-amber-600"}>
                  {chk.passed ? t.pass : t.check}
                </span>
              </div>
              <p className="mt-1 opacity-75">{chk.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Visual Agent Execution Trace with proportional latency bars */}
      {trace.length > 0 && showTrace && (
        <div
          className={`mt-4 space-y-3 rounded-xl border p-4 ${
            darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider opacity-70">
            <span>{t.traceHeading}</span>
            <div className="flex flex-wrap items-center gap-3 font-mono">
              {result.tokenUsage && (
                <span className="text-teal-600">
                  {(
                    result.tokenUsage.promptTokens +
                    result.tokenUsage.completionTokens
                  ).toLocaleString()}{" "}
                  tok • ${result.tokenUsage.estimatedCostUsd.toFixed(5)}
                </span>
              )}
              <span>
                {t.traceTotal}: {result.totalDurationMs}ms
              </span>
            </div>
          </div>

          {result.repairDiff && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                result.repairDiff.improved
                  ? "border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              <span className="font-bold">
                {result.repairDiff.improved ? t.repairImproved : t.repairKept}
              </span>{" "}
              {sym}
              {result.repairDiff.beforeSum.toFixed(2)} → {sym}
              {result.repairDiff.afterSum.toFixed(2)} (Δ {sym}
              {Math.abs(result.repairDiff.beforeDelta).toFixed(2)} → {sym}
              {Math.abs(result.repairDiff.afterDelta).toFixed(2)})
            </div>
          )}

          <div className="space-y-2">
            {trace.map((step) => {
              const barWidth =
                step.durationMs > 0
                  ? Math.max(6, Math.round((step.durationMs / maxStepMs) * 100))
                  : 3;
              const barColor =
                step.status === "completed"
                  ? "bg-emerald-600"
                  : step.status === "repaired"
                  ? "bg-teal-600"
                  : step.status === "fallback"
                  ? "bg-amber-500"
                  : "bg-zinc-400";

              return (
                <div
                  key={step.id}
                  className={`rounded-lg border p-3 text-xs ${
                    darkMode ? "border-zinc-800 bg-[#11181c]" : "border-zinc-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{step.label}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          step.status === "completed"
                            ? "bg-emerald-600/15 text-emerald-600"
                            : step.status === "repaired"
                            ? "bg-teal-600/15 text-teal-600"
                            : "bg-amber-500/15 text-amber-600"
                        }`}
                      >
                        {step.status}
                      </span>
                      <span className="font-mono text-[10px] opacity-70">
                        {step.durationMs}ms
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-500/15">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <p className="mt-1.5 opacity-80">{step.detail}</p>
                  {step.model && (
                    <p dir="ltr" className="mt-0.5 font-mono text-[10px] text-teal-600">
                      {step.model}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {result.driftAlert && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            result.driftAlert.direction === "down"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          }`}
        >
          {result.driftAlert.direction === "down" ? (
            <TrendingDown className="h-4 w-4 shrink-0" />
          ) : (
            <TrendingUp className="h-4 w-4 shrink-0" />
          )}
          <span>{result.driftAlert.message}</span>
        </div>
      )}

      {result.note && (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
          {result.note}
        </div>
      )}

      {/* 4 Balanced KPI Cards */}
      <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-800 bg-[#053b2c] p-4 text-white">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
            <TrendingDown className="h-4 w-4 shrink-0" />
            <span>{t.kpiSavingsTitle}</span>
            <InfoTip darkMode={true} text={t.kpiSavingsTip} />
          </div>
          <div dir="ltr" className="mt-2 font-mono text-3xl font-black tabular-nums">
            {sym}
            {liveMetrics.annualSavings.toFixed(0)}
            <span className="font-sans text-xs font-semibold text-emerald-200/80">
              /yr
            </span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-emerald-200/80">
            {t.kpiMonthlyPrefix} {sym}
            {liveMetrics.monthlySavings.toFixed(0)}/mo
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{t.kpiAnomalyTitle}</span>
            <InfoTip darkMode={darkMode} text={t.kpiAnomalyTip} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`font-mono text-3xl font-black tabular-nums ${riskColor}`}>
              {result.anomalyScore}
            </span>
            <span className="text-xs font-medium opacity-65">
              / 100 ({result.anomalyLabel} {t.kpiRiskSuffix})
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-500/20">
            <div
              className={`h-full rounded-full ${riskBarColor}`}
              style={{ width: `${Math.min(100, Math.max(5, result.anomalyScore))}%` }}
            />
          </div>
          {result.mlDiagnostics && (
            <div dir="ltr" className="mt-1.5 font-mono text-[10px] opacity-65">
              Rate {result.mlDiagnostics.rateDeviationPct >= 0 ? "+" : ""}
              {result.mlDiagnostics.rateDeviationPct}% • z={result.mlDiagnostics.usageZScore}
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border p-4 ${
            darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-500">
            <Receipt className="h-4 w-4 shrink-0" />
            <span>{t.kpiFeesTitle}</span>
            <InfoTip darkMode={darkMode} text={t.kpiFeesTip} />
          </div>
          <div dir="ltr" className="mt-2 font-mono text-3xl font-black tabular-nums">
            {sym}
            {liveMetrics.disputableTotal.toFixed(2)}
          </div>
          {meterCheck?.status === "overbilled" && (
            <div className="mt-1.5 text-[11px] font-semibold text-rose-500">
              {t.kpiMeterClaimPrefix}: {sym}
              {meterCheck.estimatedOverchargeAmount.toFixed(2)}
            </div>
          )}
        </div>

        <div
          className={`rounded-xl border p-4 ${
            darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-600">
            <Scale className="h-4 w-4 shrink-0" />
            <span>{t.kpiRateTitle}</span>
            <InfoTip darkMode={darkMode} text={t.kpiRateTip} />
          </div>
          <div dir="ltr" className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-black tabular-nums">
              {sym}
              {result.bill.ratePerKwh.toFixed(3)}
            </span>
            <span className="text-[11px] opacity-60">/kWh</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="opacity-70">
              {t.kpiBenchmarkLabel}:{" "}
              <span dir="ltr" className="font-mono font-bold text-teal-600">
                {sym}
                {result.bill.recommendedRate.toFixed(3)}
              </span>
            </span>
            {rateGapPct > 0 && (
              <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600">
                -{rateGapPct}%
              </span>
            )}
            {result.liveMarketBenchmark?.appliedToSavings && (
              <span className="rounded bg-teal-600/15 px-1.5 py-0.5 text-[10px] font-bold text-teal-600">
                {t.kpiLiveLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
