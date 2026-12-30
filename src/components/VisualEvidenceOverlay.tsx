"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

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
}

export default function VisualEvidenceOverlay({
  imageUrl,
  alt,
  boxes,
  maxHeightClass = "max-h-72",
  darkMode = false,
}: VisualEvidenceOverlayProps) {
  const [showBoxes, setShowBoxes] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasBoxes = boxes.length > 0;

  return (
    <div className="space-y-2">
      {hasBoxes && (
        <div className="flex items-center justify-between text-[11px]">
          <span className={darkMode ? "text-zinc-400" : "text-zinc-600"}>
            {boxes.length} visual evidence region{boxes.length > 1 ? "s" : ""} grounded
          </span>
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
            {showBoxes ? "Hide Boxes" : "Show Boxes"}
          </button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-xl border border-zinc-700/30 bg-black/5">
        <div className="relative mx-auto w-fit max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            className={`${maxHeightClass} w-auto max-w-full object-contain block`}
          />

          {hasBoxes &&
            showBoxes &&
            boxes.map((box, idx) => {
              const [ymin, xmin, ymax, xmax] = box.bbox;
              const top = `${Math.max(0, Math.min(100, ymin / 10))}%`;
              const left = `${Math.max(0, Math.min(100, xmin / 10))}%`;
              const height = `${Math.max(2, Math.min(100, (ymax - ymin) / 10))}%`;
              const width = `${Math.max(2, Math.min(100, (xmax - xmin) / 10))}%`;

              const borderClass =
                box.variant === "danger"
                  ? "border-rose-500 bg-rose-500/15"
                  : box.variant === "warning"
                  ? "border-amber-500 bg-amber-500/15"
                  : "border-emerald-500 bg-emerald-500/15";

              const tagClass =
                box.variant === "danger"
                  ? "bg-rose-600 text-white"
                  : box.variant === "warning"
                  ? "bg-amber-500 text-zinc-950"
                  : "bg-emerald-600 text-white";

              return (
                <div
                  key={`${box.label}-${idx}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  style={{ top, left, width, height }}
                  className={`absolute rounded border-2 transition ${borderClass}`}
                  title={`${box.label}${box.amount ? ` (${box.amount})` : ""}`}
                >
                  {hoveredIdx === idx && (
                    <div
                      className={`absolute -top-7 left-0 z-20 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-bold shadow-lg ${tagClass}`}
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
