"use client";

import { Gauge, ArrowRight, ArrowLeft } from "lucide-react";
import type { MeterCrossCheck } from "@/app/api/analyze/route";
import VisualEvidenceOverlay from "@/components/VisualEvidenceOverlay";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface MeterCrossCheckCardProps {
  meterCheck: MeterCrossCheck;
  imageUrl?: string | null;
  currency: string;
  darkMode: boolean;
  cardClass: string;
  uiLang: UiLang;
  onGoToDispute: () => void;
}

export default function MeterCrossCheckCard({
  meterCheck,
  imageUrl,
  currency,
  darkMode,
  cardClass,
  uiLang,
  onGoToDispute,
}: MeterCrossCheckCardProps) {
  const t = TRANSLATIONS[uiLang].audit;
  const ArrowIcon = uiLang === "he" ? ArrowLeft : ArrowRight;

  const maxReading = Math.max(
    1,
    meterCheck.billedReadingKwh,
    meterCheck.actualMeterReadingKwh
  );
  const billedPct = Math.round((meterCheck.billedReadingKwh / maxReading) * 100);
  const actualPct =
    meterCheck.actualMeterReadingKwh > 0
      ? Math.round((meterCheck.actualMeterReadingKwh / maxReading) * 100)
      : 0;

  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 ${
        meterCheck.status === "overbilled"
          ? darkMode
            ? "border-rose-500/50 bg-rose-950/20"
            : "border-rose-200 bg-rose-50/70"
          : meterCheck.status === "unreadable"
          ? darkMode
            ? "border-amber-500/50 bg-amber-950/20"
            : "border-amber-200 bg-amber-50/70"
          : cardClass
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="h-5 w-5 shrink-0 text-amber-600" />
          <h2 className="text-base font-bold">{t.meterCardTitle}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              meterCheck.readingBasis === "estimated"
                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                : meterCheck.readingBasis === "actual"
                ? "bg-emerald-600/15 text-emerald-600"
                : "bg-zinc-500/15 text-zinc-500"
            }`}
          >
            {meterCheck.readingBasis === "estimated"
              ? t.basisEstimated
              : meterCheck.readingBasis === "actual"
              ? t.basisActual
              : t.basisUnknown}
          </span>
          {meterCheck.meterSerialOnBill && (
            <span
              dir="ltr"
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                meterCheck.serialMatch === false
                  ? "bg-rose-500/15 text-rose-500"
                  : meterCheck.serialMatch === true
                  ? "bg-emerald-600/15 text-emerald-600"
                  : "bg-zinc-500/15 text-zinc-500"
              }`}
            >
              {meterCheck.serialMatch === true
                ? `${t.serialMatch}: ${meterCheck.meterSerialOnBill}`
                : meterCheck.serialMatch === false
                ? `${t.serialMismatch}: ${meterCheck.meterSerialOnBill}`
                : `${t.serialLabel}: ${meterCheck.meterSerialOnBill}`}
            </span>
          )}
          <span className="rounded-full bg-[#053b2c] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
            {meterCheck.meterType}
          </span>
        </div>
      </div>

      <div className="grid items-center gap-5 md:grid-cols-12">
        {imageUrl && (
          <div className="md:col-span-5">
            <VisualEvidenceOverlay
              imageUrl={imageUrl}
              alt="Physical electric meter display"
              maxHeightClass="max-h-52"
              darkMode={darkMode}
              uiLang={uiLang}
              boxes={
                meterCheck.meterDisplayBbox
                  ? [
                      {
                        label: "LCD Register",
                        amount:
                          meterCheck.actualMeterReadingKwh > 0
                            ? `${meterCheck.actualMeterReadingKwh.toLocaleString()} kWh`
                            : t.unreadable,
                        bbox: meterCheck.meterDisplayBbox,
                        variant:
                          meterCheck.status === "overbilled"
                            ? "danger"
                            : meterCheck.status === "unreadable"
                            ? "warning"
                            : "ok",
                      },
                    ]
                  : []
              }
            />
          </div>
        )}

        <div className={`space-y-4 ${imageUrl ? "md:col-span-7" : "md:col-span-12"}`}>
          <div className="grid grid-cols-3 gap-3">
            <div
              className={`rounded-xl border p-3 ${
                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-60">
                {t.billedReading}
              </div>
              <div dir="ltr" className="mt-1 font-mono text-base font-black tabular-nums">
                {meterCheck.billedReadingKwh.toLocaleString()} kWh
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-60">
                {t.physicalMeter}
              </div>
              <div
                dir="ltr"
                className={`mt-1 font-mono text-base font-black tabular-nums ${
                  meterCheck.status === "unreadable"
                    ? "text-amber-600"
                    : "text-emerald-600"
                }`}
              >
                {meterCheck.status === "unreadable"
                  ? t.unreadable
                  : `${meterCheck.actualMeterReadingKwh.toLocaleString()} kWh`}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-60">
                {t.discrepancy}
              </div>
              <div
                dir="ltr"
                className={`mt-1 font-mono text-base font-black tabular-nums ${
                  meterCheck.status === "overbilled"
                    ? "text-rose-500"
                    : meterCheck.status === "unreadable"
                    ? "text-amber-600"
                    : "text-emerald-600"
                }`}
              >
                {meterCheck.status === "unreadable"
                  ? "—"
                  : `${meterCheck.discrepancyKwh > 0 ? "+" : ""}${meterCheck.discrepancyKwh} kWh`}
                {meterCheck.estimatedOverchargeAmount > 0 && (
                  <span className="block font-sans text-xs font-semibold">
                    (~{currency}
                    {meterCheck.estimatedOverchargeAmount.toFixed(2)})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Visual Reading Comparison Bar */}
          {meterCheck.status !== "unreadable" && (
            <div className="space-y-2 text-[11px]">
              <div>
                <div className="mb-1 flex justify-between opacity-75">
                  <span>{t.billedReading}</span>
                  <span dir="ltr" className="font-mono font-bold">
                    {meterCheck.billedReadingKwh.toLocaleString()} kWh
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-500/15">
                  <div
                    className={`h-full rounded-full ${
                      meterCheck.status === "overbilled"
                        ? "bg-rose-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${billedPct}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between opacity-75">
                  <span>{t.physicalMeter}</span>
                  <span dir="ltr" className="font-mono font-bold">
                    {meterCheck.actualMeterReadingKwh.toLocaleString()} kWh
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-500/15">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${actualPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <p className="text-xs leading-relaxed opacity-85">
            {meterCheck.explanation}
          </p>

          {meterCheck.status === "overbilled" && (
            <button
              type="button"
              onClick={onGoToDispute}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 print:hidden"
            >
              {t.reviewMeterEmail}
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
