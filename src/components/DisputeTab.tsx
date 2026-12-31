"use client";

import { useState } from "react";
import { Mail, RotateCcw, Copy, Check, ExternalLink, Download, Globe } from "lucide-react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import TransparencyPanel from "@/components/TransparencyPanel";
import { parseMailtoFields } from "@/lib/disputeEmail";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface DisputeTabProps {
  result: AnalysisResult;
  emailLang: "en" | "he";
  customEmail: string;
  onChangeEmail: (text: string) => void;
  onSwitchEmailLang: (lang: "en" | "he") => void;
  onResetEmail: () => void;
  darkMode: boolean;
  cardClass: string;
  uiLang: UiLang;
}

export default function DisputeTab({
  result,
  emailLang,
  customEmail,
  onChangeEmail,
  onSwitchEmailLang,
  onResetEmail,
  darkMode,
  cardClass,
  uiLang,
}: DisputeTabProps) {
  const t = TRANSLATIONS[uiLang].dispute;
  const [copied, setCopied] = useState(false);

  const mailtoFields = parseMailtoFields(
    customEmail,
    `Account Billing Review - ${result.bill.provider}`
  );
  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    mailtoFields.subject
  )}&body=${encodeURIComponent(mailtoFields.body)}`;

  async function handleCopy() {
    if (!customEmail) return;
    await navigator.clipboard.writeText(customEmail);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    const blob = new Blob([customEmail], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = result.bill.provider
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `wattwise-dispute-${safeName || "bill"}-${emailLang}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <section className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-bold">
              <Mail className="h-5 w-5 shrink-0 text-teal-600" />
              <h2>{t.title}</h2>
            </div>
            {result.liveMarketBenchmark && result.liveMarketBenchmark.sourceCount > 0 && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-600">
                <Globe className="h-3.5 w-3.5" />
                {t.liveGroundedNote}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {/* Always offer bilingual EN / HE dispute toggle */}
            <div
              role="group"
              aria-label="Dispute email language"
              className={`inline-flex rounded-full border p-0.5 text-xs font-bold ${
                darkMode
                  ? "border-zinc-700 bg-zinc-900"
                  : "border-zinc-300 bg-stone-100"
              }`}
            >
              <button
                type="button"
                onClick={() => onSwitchEmailLang("en")}
                className={`rounded-full px-3 py-1 transition ${
                  emailLang === "en"
                    ? "bg-[#053b2c] text-white"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onSwitchEmailLang("he")}
                className={`rounded-full px-3 py-1 transition ${
                  emailLang === "he"
                    ? "bg-[#053b2c] text-white"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                עברית
              </button>
            </div>

            <button
              type="button"
              onClick={onResetEmail}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.reset}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              {t.downloadTxt}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? t.copied : t.copy}
            </button>

            <a
              href={mailtoHref}
              className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              {t.openMail} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <textarea
          dir={emailLang === "he" ? "rtl" : "ltr"}
          value={customEmail}
          onChange={(e) => onChangeEmail(e.target.value)}
          rows={13}
          aria-label={t.title}
          className={`w-full rounded-xl p-5 font-sans text-sm leading-relaxed outline-none ${
            darkMode
              ? "border border-zinc-800 bg-zinc-950/70 text-zinc-200 focus:border-emerald-500"
              : "border border-zinc-200 bg-stone-50 text-zinc-800 focus:border-[#053b2c]"
          }`}
        />
      </section>

      <TransparencyPanel
        mode={result.mode}
        modelsUsed={result.modelsUsed}
        tavilySources={result.tavilySources}
        tavilyItems={result.tavilyItems}
        liveMarketBenchmark={result.liveMarketBenchmark}
        darkMode={darkMode}
        currency={result.currency}
        uiLang={uiLang}
        tokenUsage={result.tokenUsage}
      />
    </div>
  );
}
