"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Undo2, RotateCcw, X } from "lucide-react";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PrivacyRedactorModalProps {
  imageDataUrl: string;
  fileName: string;
  darkMode: boolean;
  uiLang?: UiLang;
  onCancel: () => void;
  onConfirm: (redactedDataUrl: string) => void;
}

export default function PrivacyRedactorModal({
  imageDataUrl,
  fileName,
  darkMode,
  uiLang = "en",
  onCancel,
  onConfirm,
}: PrivacyRedactorModalProps) {
  const t = TRANSLATIONS[uiLang].redactor;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [rects, setRects] = useState<Rect[]>([]);
  const [drawing, setDrawing] = useState<Rect | null>(null);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setLoaded(true);
    };
    img.src = imageDataUrl;
  }, [imageDataUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  useEffect(() => {
    if (!loaded || !imgRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);

    ctx.fillStyle = "#09090b";
    for (const r of rects) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    if (drawing) {
      ctx.fillStyle = "rgba(9, 9, 11, 0.72)";
      ctx.fillRect(drawing.x, drawing.y, drawing.w, drawing.h);
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = Math.max(2, Math.round(canvas.width / 350));
      ctx.strokeRect(drawing.x, drawing.y, drawing.w, drawing.h);
    }
  }, [loaded, rects, drawing]);

  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasCoords(e);
    setStartPos(pt);
    setDrawing({ x: pt.x, y: pt.y, w: 0, h: 0 });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!startPos) return;
    const pt = getCanvasCoords(e);
    setDrawing({
      x: Math.min(startPos.x, pt.x),
      y: Math.min(startPos.y, pt.y),
      w: Math.abs(pt.x - startPos.x),
      h: Math.abs(pt.y - startPos.y),
    });
  }

  function handlePointerUp() {
    if (drawing && drawing.w > 6 && drawing.h > 6) {
      setRects((prev) => [...prev, drawing]);
    }
    setStartPos(null);
    setDrawing(null);
  }

  function handleConfirm() {
    if (!canvasRef.current || !imgRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(imgRef.current, 0, 0);
      ctx.fillStyle = "#09090b";
      for (const r of rects) {
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }
    const redactedDataUrl = canvas.toDataURL("image/jpeg", 0.9);
    onConfirm(redactedDataUrl);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        className={`flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkMode
            ? "border-zinc-700 bg-[#11181c] text-zinc-100"
            : "border-zinc-200 bg-white text-zinc-900"
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-500/20 bg-[#053b2c] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" />
            <div>
              <h3 className="text-sm font-bold leading-tight">{t.title}</h3>
              <p className="text-[11px] text-emerald-200/85">
                {t.subtitlePrefix} {fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.cancel}
            className="rounded-lg p-1.5 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-zinc-950/10 p-4">
          <div className="mx-auto flex justify-center">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="max-h-[60vh] max-w-full cursor-crosshair touch-none rounded-xl border border-zinc-500/30 bg-white shadow-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-500/20 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={() => setRects((prev) => prev.slice(0, -1))}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              <Undo2 className="h-3.5 w-3.5" />
              {t.undo}
            </button>
            <button
              type="button"
              disabled={rects.length === 0}
              onClick={() => setRects([])}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.reset}
            </button>
            <span className="text-[11px] opacity-65">
              {rects.length} {t.areasRedacted}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                darkMode
                  ? "border-zinc-700 hover:bg-zinc-800"
                  : "border-zinc-300 hover:bg-stone-100"
              }`}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              {t.confirm}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
