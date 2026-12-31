"use client";

import type { AnalysisResult } from "@/app/api/analyze/route";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface PrintableAuditReportProps {
  result: AnalysisResult;
  liveMetrics: {
    disputableTotal: number;
    monthlySavings: number;
    annualSavings: number;
  };
  excludedFees: string[];
  customEmail: string;
  emailLang: "en" | "he";
  uiLang: UiLang;
  reportDate: string;
}

export default function PrintableAuditReport({
  result,
  liveMetrics,
  excludedFees,
  customEmail,
  emailLang,
  uiLang,
  reportDate,
}: PrintableAuditReportProps) {
  const t = TRANSLATIONS[uiLang].print;
  const auditT = TRANSLATIONS[uiLang].audit;
  const sym = result.currency || "$";

  return (
    <article
      dir={TRANSLATIONS[uiLang].dir}
      className="hidden bg-white text-slate-900 print:block"
    >
      {/* Dossier Header */}
      <header className="flex items-start justify-between border-b-2 border-[#053b2c] pb-4">
        <div>
          <div className="text-xl font-black text-[#053b2c]">WattWise.AI</div>
          <h1 className="mt-1 text-lg font-extrabold">{t.reportTitle}</h1>
          <p className="text-xs text-slate-600">
            {result.bill.provider} • {result.bill.period} • {result.detectedLanguage}
          </p>
        </div>
        <div className="text-end text-xs text-slate-600">
          <div className="font-bold text-slate-900">{t.generatedOn}</div>
          <div>{reportDate}</div>
          <div className="mt-1 font-mono text-[10px]">
            Mode: {result.mode.toUpperCase()} • {result.totalDurationMs}ms
          </div>
        </div>
      </header>

      {/* 4 KPI Summary Row */}
      <section className="mt-4 grid grid-cols-4 gap-3 print-avoid-break">
        <div className="rounded-lg border border-[#053b2c] bg-[#053b2c] p-3 text-white">
          <div className="text-[10px] font-bold uppercase text-emerald-200">
            {auditT.kpiSavingsTitle}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-black">
            {sym}
            {liveMetrics.annualSavings.toFixed(0)}/yr
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {auditT.kpiAnomalyTitle}
          </div>
          <div className="mt-1 font-mono text-xl font-black">
            {result.anomalyScore}/100
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {auditT.kpiFeesTitle}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-black">
            {sym}
            {liveMetrics.disputableTotal.toFixed(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {auditT.fieldTotal}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-black">
            {sym}
            {result.bill.totalAmount.toFixed(2)}
          </div>
        </div>
      </section>

      {/* Executive Summary */}
      <section className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-3.5 print-avoid-break">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#053b2c]">
          {auditT.summaryTitle}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-800">
          {result.plainEnglishSummary}
        </p>
      </section>

      {/* Meter Cross-Check Summary */}
      {result.meterCrossCheck?.performed && (
        <section className="mt-4 rounded-lg border border-slate-300 p-3.5 print-avoid-break">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#053b2c]">
            {t.meterSectionTitle}
          </h2>
          <div className="mt-2 grid grid-cols-4 gap-2 text-xs">
            <div>
              <span className="block text-[10px] text-slate-500">{auditT.billedReading}</span>
              <span className="font-mono font-bold">
                {result.meterCrossCheck.billedReadingKwh.toLocaleString()} kWh
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-500">{auditT.physicalMeter}</span>
              <span className="font-mono font-bold">
                {result.meterCrossCheck.status === "unreadable"
                  ? auditT.unreadable
                  : `${result.meterCrossCheck.actualMeterReadingKwh.toLocaleString()} kWh`}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-500">{auditT.discrepancy}</span>
              <span className="font-mono font-bold">
                {result.meterCrossCheck.discrepancyKwh} kWh (~{sym}
                {result.meterCrossCheck.estimatedOverchargeAmount.toFixed(2)})
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-slate-500">{auditT.serialLabel}</span>
              <span className="font-mono font-bold">
                {result.meterCrossCheck.meterSerialOnBill || "—"}
              </span>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-700">
            {result.meterCrossCheck.explanation}
          </p>
        </section>
      )}

      {/* Verification Table */}
      <section className="mt-4 print-avoid-break">
        <h2 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#053b2c]">
          {t.verificationTitle} ({result.verification.status.toUpperCase()} •{" "}
          {result.verification.confidenceScore}%)
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            {result.verification.checks.map((c) => (
              <tr key={c.name} className="border-b border-slate-200">
                <td className="p-2 font-bold">{c.name}</td>
                <td className="p-2 font-mono">{c.expected} vs {c.actual}</td>
                <td className="p-2 text-slate-600">{c.detail}</td>
                <td
                  className={`p-2 text-end font-bold ${
                    c.passed ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {c.passed ? auditT.pass : auditT.check}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Itemized Table */}
      <section className="mt-4 print-avoid-break">
        <h2 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#053b2c]">
          {t.lineItemsTitle}
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="border-b border-slate-300 p-2 text-start">{t.colItem}</th>
              <th className="border-b border-slate-300 p-2 text-start">{t.colCategory}</th>
              <th className="border-b border-slate-300 p-2 text-start">{t.colStatus}</th>
              <th className="border-b border-slate-300 p-2 text-end">{t.colAmount}</th>
            </tr>
          </thead>
          <tbody>
            {result.bill.lineItems.map((item) => {
              const isExcluded = excludedFees.includes(item.label);
              const statusLabel = item.disputable
                ? isExcluded
                  ? t.statusExcluded
                  : t.statusFlagged
                : t.statusStandard;
              return (
                <tr key={item.label} className="border-b border-slate-200">
                  <td className="p-2 font-medium">{item.label}</td>
                  <td className="p-2 uppercase text-slate-600">{item.category}</td>
                  <td
                    className={`p-2 font-bold ${
                      item.disputable && !isExcluded
                        ? "text-rose-700"
                        : "text-slate-600"
                    }`}
                  >
                    {statusLabel}
                  </td>
                  <td dir="ltr" className="p-2 text-end font-mono font-bold">
                    {sym}
                    {item.amount.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Dispute Letter */}
      <section className="mt-4 rounded-lg border border-slate-300 p-4 print-avoid-break">
        <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#053b2c]">
          {t.disputeTitle}
        </h2>
        <pre
          dir={emailLang === "he" ? "rtl" : "ltr"}
          className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800"
        >
          {customEmail}
        </pre>
      </section>

      {/* Sources */}
      <section className="mt-4 text-[11px] text-slate-600 print-avoid-break">
        <div className="font-bold text-slate-800">{t.sourcesTitle}</div>
        <ul className="mt-1 list-disc space-y-0.5 ps-4">
          {result.tavilySources.map((src) => (
            <li key={src}>{src}</li>
          ))}
        </ul>
      </section>

      <footer className="mt-5 border-t border-slate-300 pt-2 text-center text-[10px] text-slate-500">
        {t.footerNote}
      </footer>
    </article>
  );
}
