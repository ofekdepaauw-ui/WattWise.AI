"use client";

import { Zap, Printer, ArrowLeft, ArrowRight, Moon, Sun, Type } from "lucide-react";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface NavbarProps {
  uiLang: UiLang;
  onChangeLang: (lang: UiLang) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  largeText: boolean;
  onToggleLargeText: () => void;
  hasResult: boolean;
  loading: boolean;
  onPrint: () => void;
  onResetHome: () => void;
}

export default function Navbar({
  uiLang,
  onChangeLang,
  darkMode,
  onToggleTheme,
  largeText,
  onToggleLargeText,
  hasResult,
  loading,
  onPrint,
  onResetHome,
}: NavbarProps) {
  const t = TRANSLATIONS[uiLang];
  const BackIcon = uiLang === "he" ? ArrowRight : ArrowLeft;

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md print:hidden ${
        darkMode
          ? "border-zinc-800/90 bg-[#090f11]/92"
          : "border-zinc-200/80 bg-white/92"
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-3">
        <button
          type="button"
          onClick={onResetHome}
          className="flex items-center gap-2.5 text-start"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#053b2c] text-emerald-300 shadow-sm ring-1 ring-emerald-400/25 sm:h-9 sm:w-9">
            <Zap className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </div>
          <div>
            <span className="block text-sm font-extrabold leading-none tracking-tight sm:text-base">
              {t.brandName}
            </span>
            <span
              className={`mt-0.5 block text-[10px] font-medium sm:text-[11px] ${
                darkMode ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              {t.brandTagline}
            </span>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {hasResult && !loading && (
            <>
              <button
                type="button"
                onClick={onPrint}
                aria-label={t.nav.printPdf}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 sm:py-1.5 sm:text-xs ${
                  darkMode
                    ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-teal-500"
                    : "border-zinc-300 bg-white text-zinc-700 hover:border-teal-600"
                }`}
              >
                <Printer className="h-3.5 w-3.5 text-teal-600" />
                <span className="hidden sm:inline">{t.nav.printPdf}</span>
              </button>
              <button
                type="button"
                onClick={onResetHome}
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
                  darkMode
                    ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500"
                    : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-600"
                }`}
              >
                <BackIcon className="h-3.5 w-3.5" />
                <span>{t.nav.newAudit}</span>
              </button>
            </>
          )}

          {/* Language Toggle */}
          <div
            role="group"
            aria-label="Interface language"
            className={`inline-flex items-center rounded-full border p-0.5 text-[11px] font-bold sm:text-xs ${
              darkMode
                ? "border-zinc-700 bg-zinc-900"
                : "border-zinc-300 bg-stone-100"
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeLang("en")}
              aria-pressed={uiLang === "en"}
              className={`rounded-full px-2 py-0.5 transition sm:px-2.5 sm:py-1 ${
                uiLang === "en"
                  ? "bg-[#053b2c] text-white"
                  : darkMode
                  ? "text-zinc-400 hover:text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang("he")}
              aria-pressed={uiLang === "he"}
              className={`rounded-full px-2 py-0.5 transition sm:px-2.5 sm:py-1 ${
                uiLang === "he"
                  ? "bg-[#053b2c] text-white"
                  : darkMode
                  ? "text-zinc-400 hover:text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              עברית
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs ${
              darkMode
                ? "border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-emerald-500"
                : "border-zinc-300 bg-white text-zinc-800 hover:border-emerald-600"
            }`}
          >
            {darkMode ? (
              <>
                <Moon className="h-3.5 w-3.5 text-emerald-400" />
                {t.nav.dark}
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                {t.nav.light}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={largeText}
            aria-label={t.nav.largeText}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 sm:py-1.5 sm:text-xs ${
              largeText
                ? "border-emerald-600 bg-emerald-600 text-white"
                : darkMode
                ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500"
                : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-600"
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.nav.largeText}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
