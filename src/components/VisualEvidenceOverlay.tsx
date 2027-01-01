"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

export interface EvidenceBox {
  label: string;
  amount?: string;
  bbox: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  variant: "danger" | "warning" | "ok";
}

interface VisualEvidenceOverlayProps {
  imageUrl: string;
  alt: string;
  boxes: EvidenceBox[];
  maxHeightClass?: string;
  darkMode?: boolean;
  activeLabel?: string | null;
  onSelectBox?: (label: string) => void;
  title?: string;
  uiLang?: UiLang;
}

export default function VisualEvidenceOverlay({
  imageUrl,
  alt,
  boxes,
  maxHeightClass = "max-h-80",
  darkMode = false,
  activeLabel = null,
  onSelectBox,
  title,
  uiLang = "en",
}: VisualEvidenceOverlayProps) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const t = TRANSLATIONS[uiLang].overlay;

  const hasBoxes = boxes.length > 0;

  return (
    <div className="space-y-2.5">
      {hasBoxes && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            {title && (
              <span className="font-bold text-teal-600">{title}</span>
            )}
            <span className={darkMode ? "text-zinc-400" : "text-zinc-600"}>
              {boxes.length} {t.regionsGrounded}
              {uiLang === "en" && boxes.length > 1 ? "s" : ""}
              {onSelectBox ? ` • ${t.clickHint}` : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowBoxes((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold transition ${
              darkMode
                ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-teal-500"
                : "border-zinc-300 bg-white text-zinc-700 hover:border-teal-600"
            }`}
          >
            {showBoxes ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {showBoxes ? t.hideBoxes : t.showBoxes}
          </button>
        </div>
      )}

      <div
        className={`relative overflow-hidden rounded-xl border p-2 ${
          darkMode
            ? "border-zinc-800 bg-zinc-950/60"
            : "border-zinc-200 bg-stone-100/80"
        }`}
      >
        <div className="relative mx-auto w-fit max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            className={`${maxHeightClass} block w-auto max-w-full rounded-lg object-contain shadow-sm`}
          />

          {hasBoxes &&
            showBoxes &&
            boxes.map((box, idx) => {
              const [ymin, xmin, ymax, xmax] = box.bbox;
              const top = `${Math.max(0, Math.min(100, ymin / 10))}%`;
              const left = `${Math.max(0, Math.min(100, xmin / 10))}%`;
              const height = `${Math.max(2, Math.min(100, (ymax - ymin) / 10))}%`;
              const width = `${Math.max(2, Math.min(100, (xmax - xmin) / 10))}%`;

              const isHighlighted = hoveredIdx === idx || activeLabel === box.label;

              const borderClass =
                box.variant === "danger"
                  ? isHighlighted
                    ? "border-rose-600 bg-rose-500/22 ring-2 ring-rose-500/50"
                    : "border-rose-500/90 bg-rose-500/10"
                  : box.variant === "warning"
                  ? isHighlighted
                    ? "border-amber-500 bg-amber-500/25 ring-2 ring-amber-400/50"
                    : "border-amber-500/90 bg-amber-500/12"
                  : isHighlighted
                  ? "border-emerald-600 bg-emerald-500/22 ring-2 ring-emerald-500/45"
                  : "border-emerald-500/75 bg-emerald-500/8";

              const tagClass =
                box.variant === "danger"
                  ? "bg-rose-600 text-white"
                  : box.variant === "warning"
                  ? "bg-amber-500 text-zinc-950"
                  : "bg-[#053b2c] text-emerald-100";

              return (
                <div
                  key={`${box.label}-${idx}`}
                  role={onSelectBox ? "button" : "presentation"}
                  tabIndex={onSelectBox ? 0 : -1}
                  aria-label={`${box.label}${box.amount ? ` ${box.amount}` : ""}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  onClick={() => onSelectBox?.(box.label)}
                  onKeyDown={(e) => {
                    if (onSelectBox && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onSelectBox(box.label);
                    }
                  }}
                  style={{ top, left, width, height }}
                  className={`absolute rounded-[4px] border-2 transition-all duration-150 ${
                    onSelectBox ? "cursor-pointer" : ""
                  } ${isHighlighted ? "z-20" : "z-10"} ${borderClass}`}
                  title={`${box.label}${box.amount ? ` (${box.amount})` : ""}`}
                >
                  {/* Numbered badge neatly inset so it never clips on small mobile screens */}
                  <span
                    className={`pointer-events-none absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black shadow-sm ${tagClass}`}
                  >
                    {idx + 1}
                  </span>

                  {isHighlighted && (
                    <div
                      dir="ltr"
                      className={`pointer-events-none absolute bottom-full left-0 z-30 mb-1.5 max-w-[220px] truncate rounded-md px-2 py-0.5 text-[10px] font-bold shadow-lg ${tagClass}`}
                    >
                      {box.label}
                      {box.amount ? ` • ${box.amount}` : ""}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
