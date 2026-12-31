"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  ShieldCheck,
  Gauge,
  X,
  FileText,
  ArrowRight,
  ArrowLeft,
  ScanEye,
  Brain,
  Mail,
  Globe,
  BadgeCheck,
} from "lucide-react";
import { SAMPLE_BILLS } from "@/lib/sampleBills";
import InfoTip from "@/components/InfoTip";
import BillHistoryPanel, { type SavedAudit } from "@/components/BillHistoryPanel";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface HeroLandingProps {
  uiLang: UiLang;
  darkMode: boolean;
  cardClass: string;
  redactBeforeUpload: boolean;
  onToggleRedact: (checked: boolean) => void;
  meterFileName: string | null;
  meterPreviewUrl: string | null;
  hasMeter: boolean;
  onBillFile: (file: File | undefined) => void;
  onMeterFile: (file: File | undefined) => void;
  onClearMeter: () => void;
  onRunSample: (billId: string) => void;
  history: SavedAudit[];
  onSelectHistory: (audit: SavedAudit) => void;
  onClearHistory: () => void;
}

export default function HeroLanding({
  uiLang,
  darkMode,
  cardClass,
  redactBeforeUpload,
  onToggleRedact,
  meterFileName,
  meterPreviewUrl,
  hasMeter,
  onBillFile,
  onMeterFile,
  onClearMeter,
  onRunSample,
  history,
  onSelectHistory,
  onClearHistory,
}: HeroLandingProps) {
  const t = TRANSLATIONS[uiLang].hero;
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const meterInputRef = useRef<HTMLInputElement>(null);
  const ArrowIcon = uiLang === "he" ? ArrowLeft : ArrowRight;

  const previewIcons = [ScanEye, Gauge, Globe, Mail];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      {/* Editorial Asymmetric Hero */}
      <section className="mb-8 overflow-hidden rounded-3xl border border-emerald-900/40 bg-[#053b2c] px-6 py-9 text-white sm:px-10 sm:py-11">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="text-3xl font-black leading-[1.12] tracking-tight sm:text-5xl">
              {t.headlineLead}{" "}
              <span className="text-emerald-300">{t.headlineAccent}</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              {t.subtitle}
            </p>

            {/* Clean 3-Stat Verified Proof Strip */}
            <div className="mt-7 grid gap-4 border-t border-emerald-400/20 pt-6 sm:grid-cols-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                  <ScanEye className="h-3.5 w-3.5 shrink-0" />
                  {t.proof1Title}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-100/75">
                  {t.proof1Sub}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Brain className="h-3.5 w-3.5 shrink-0" />
                  {t.proof2Title}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-100/75">
                  {t.proof2Sub}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-300">
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  {t.proof3Title}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-100/75">
                  {t.proof3Sub}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Hairline Pipeline Preview */}
          <div className="rounded-2xl border border-emerald-400/20 bg-[#042d22] p-5 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between border-b border-emerald-400/15 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {t.previewTitle}
                </div>
                <div className="text-[11px] text-emerald-100/70">
                  {t.previewSub}
                </div>
              </div>
              <BadgeCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <ol className="divide-y divide-emerald-400/15">
              {t.previewSteps.map((step, idx) => {
                const Icon = previewIcons[idx] || ScanEye;
                return (
                  <li key={step.title} className="flex items-start gap-3 py-2.5 first:pt-1 last:pb-0">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">
                        {step.title}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-emerald-100/75">
                        {step.detail}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Two-Column Intake */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div
            role="button"
            tabIndex={0}
            aria-label={t.uploadTitle}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              onBillFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`group flex min-h-[250px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition ${
              dragActive
                ? "border-teal-500 bg-teal-500/10"
                : darkMode
                ? "border-zinc-700 bg-[#11181c] hover:border-emerald-500"
                : "border-zinc-300 bg-white hover:border-[#053b2c] hover:bg-emerald-50/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                onBillFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#053b2c] text-emerald-300 shadow-sm transition group-hover:scale-105">
              <Upload className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold">{t.uploadTitle}</h2>
            <p
              className={`mt-1.5 max-w-xs text-sm ${
                darkMode ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              {t.uploadDesc}
            </p>
            <span className="mt-4 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition group-hover:bg-emerald-700">
              {t.uploadCta}
            </span>
            <label
              onClick={(e) => e.stopPropagation()}
              className={`mt-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                redactBeforeUpload
                  ? "border-emerald-600 bg-emerald-600/10 text-emerald-600"
                  : darkMode
                  ? "border-zinc-700 bg-zinc-900 text-zinc-300"
                  : "border-zinc-200 bg-stone-50 text-zinc-600"
              }`}
            >
              <input
                type="checkbox"
                checked={redactBeforeUpload}
                onChange={(e) => onToggleRedact(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-600"
              />
              <ShieldCheck className="h-3.5 w-3.5" />
              {t.redactLabel}
            </label>
          </div>

          {/* Optional Multi-Image Physical Meter Photo */}
          <div className={`rounded-2xl border p-4 ${cardClass}`}>
            <input
              ref={meterInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                onMeterFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {meterPreviewUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={meterPreviewUrl}
                    alt="Attached electric meter preview"
                    className="h-11 w-14 shrink-0 rounded-lg border border-zinc-400/30 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
                    <Gauge className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className="truncate">{t.meterTitle}</span>
                    <InfoTip darkMode={darkMode} text={t.meterInfo} />
                  </div>
                  <p className="truncate text-[11px] opacity-65">
                    {meterFileName ? `${t.meterAttached}: ${meterFileName}` : t.meterEmpty}
                  </p>
                </div>
              </div>
              {meterFileName ? (
                <button
                  type="button"
                  onClick={onClearMeter}
                  aria-label={t.meterRemove}
                  className="shrink-0 rounded-full p-1.5 text-rose-500 transition hover:bg-rose-500/10"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => meterInputRef.current?.click()}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    darkMode
                      ? "border-zinc-700 hover:border-amber-500"
                      : "border-zinc-300 hover:border-amber-600"
                  }`}
                >
                  {t.meterAdd}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 1-Click Sample Bills */}
        <div className="flex flex-col justify-between gap-3 lg:col-span-7">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider opacity-65">
              {t.samplesLabel}
            </span>
            <span className="text-xs font-semibold text-teal-600">
              {hasMeter ? t.samplesWithMeter : t.samplesInstant}
            </span>
          </div>

          {SAMPLE_BILLS.map((bill, idx) => (
            <motion.button
              key={bill.id}
              type="button"
              initial={{ opacity: 0, x: uiLang === "he" ? -10 : 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              whileHover={{ x: uiLang === "he" ? -4 : 4 }}
              onClick={() => onRunSample(bill.id)}
              className={`flex items-center justify-between gap-4 rounded-2xl border p-4.5 text-start transition sm:p-5 ${cardClass} hover:border-emerald-600`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    idx === 0
                      ? "bg-[#053b2c] text-emerald-300"
                      : idx === 1
                      ? "bg-amber-500/15 text-amber-600"
                      : idx === 2
                      ? "bg-teal-600/15 text-teal-600"
                      : "bg-emerald-600/15 text-emerald-600"
                  }`}
                >
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-bold sm:text-base">
                      {bill.title}
                    </h3>
                    {bill.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          idx === 0
                            ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-teal-600/12 text-teal-700 dark:text-teal-300"
                        }`}
                      >
                        {bill.badge}
                      </span>
                    )}
                  </div>
                  <p className={`mt-0.5 text-xs sm:text-sm ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                    {bill.subtitle}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span
                  dir="ltr"
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                    darkMode ? "bg-zinc-800 text-zinc-100" : "bg-stone-100 text-zinc-900"
                  }`}
                >
                  {bill.currency || "$"}
                  {bill.totalAmount.toFixed(2)}
                </span>
                <ArrowIcon className="h-4 w-4 text-emerald-600" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Saved Audit History */}
      <BillHistoryPanel
        history={history}
        darkMode={darkMode}
        uiLang={uiLang}
        onSelect={onSelectHistory}
        onClear={onClearHistory}
      />

      {/* 3-Pillar Strip */}
      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {t.pillars.map((item, idx) => {
          const icons = [ScanEye, BadgeCheck, Mail];
          const accents = ["text-teal-600", "text-amber-600", "text-emerald-600"];
          const Icon = icons[idx];
          return (
            <div key={item.title} className={`rounded-2xl border p-5 ${cardClass}`}>
              <Icon className={`h-5 w-5 ${accents[idx]}`} />
              <h3 className="mt-3 text-sm font-bold">{item.title}</h3>
              <p className={`mt-1 text-xs leading-relaxed ${darkMode ? "text-zinc-400" : "text-zinc-600"}`}>
                {item.desc}
              </p>
            </div>
          );
        })}
      </section>
    </motion.div>
  );
}
