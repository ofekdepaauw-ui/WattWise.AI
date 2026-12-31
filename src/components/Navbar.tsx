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
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onResetHome}
          className="flex items-center gap-2.5 text-start"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#053b2c] text-emerald-300 shadow-sm ring-1 ring-emerald-400/25">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold leading-none tracking-tight">
              {t.brandName}
            </span>
            <span
              className={`mt-0.5 block text-[11px] font-medium ${
                darkMode ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              {t.brandTagline}
            </span>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {hasResult && !loading && (
            <>
              <button
                type="button"
                onClick={onPrint}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  darkMode
                    ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500"
                    : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-600"
                }`}
              >
                <BackIcon className="h-3.5 w-3.5" />
                {t.nav.newAudit}
              </button>
            </>
          )}

          {/* Language Toggle */}
          <div
            role="group"
            aria-label="Interface language"
            className={`inline-flex items-center rounded-full border p-0.5 text-xs font-bold ${
              darkMode
                ? "border-zinc-700 bg-zinc-900"
                : "border-zinc-300 bg-stone-100"
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeLang("en")}
              aria-pressed={uiLang === "en"}
              className={`rounded-full px-2.5 py-1 transition ${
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
              className={`rounded-full px-2.5 py-1 transition ${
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
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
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
