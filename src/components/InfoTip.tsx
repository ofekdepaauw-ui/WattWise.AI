"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";

interface InfoTipProps {
  text: string;
  darkMode?: boolean;
}

export default function InfoTip({ text, darkMode = false }: InfoTipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            setOpen((v) => !v);
          }
        }}
        aria-label="More information"
        className={`inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full transition ${
          darkMode
            ? "text-zinc-400 hover:text-emerald-400"
            : "text-zinc-400 hover:text-emerald-600"
        }`}
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </span>

      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-xl border p-3 text-left text-xs font-normal leading-relaxed shadow-xl ${
            darkMode
              ? "border-zinc-700 bg-zinc-900 text-zinc-100"
              : "border-zinc-200 bg-zinc-900 text-white"
          }`}
        >
          {text}
        </span>
      )}
    </span>
  );
}