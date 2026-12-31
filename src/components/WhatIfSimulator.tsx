"use client";

import { useState, useMemo } from "react";
import { Sliders, Leaf, Zap, TrendingDown, Sparkles } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import InfoTip from "@/components/InfoTip";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";

interface WhatIfSimulatorProps {
  currency: string;
  currentMonthlyBill: number;
  optimizedMonthlyBill: number;
  kwhUsed: number;
  darkMode: boolean;
  uiLang?: UiLang;
}

type PlanType = "flat" | "tou" | "solar";

const PLAN_FACTORS: Record<PlanType, number> = {
  flat: 1.0,
  tou: 0.91,
  solar: 0.87,
};

const PRESET_CONFIG: { plan: PlanType; peak: number; eff: number }[] = [
  { plan: "flat", peak: 0, eff: 0 },
  { plan: "tou", peak: 30, eff: 10 },
  { plan: "solar", peak: 55, eff: 22 },
];

export default function WhatIfSimulator({
  currency,
  currentMonthlyBill,
  optimizedMonthlyBill,
  kwhUsed,
  darkMode,
  uiLang = "en",
}: WhatIfSimulatorProps) {
  const [peakShift, setPeakShift] = useState(25);
  const [efficiencyCut, setEfficiencyCut] = useState(10);
  const [plan, setPlan] = useState<PlanType>("tou");
  const t = TRANSLATIONS[uiLang].simulator;

  const sim = useMemo(() => {
    const peakBonus = plan === "tou" ? peakShift * 0.0028 : peakShift * 0.001;
    const effCut = efficiencyCut * 0.0075;
    const combinedFactor = Math.max(0.55, PLAN_FACTORS[plan] - peakBonus - effCut);

    const simulatedMonthly = Math.max(
      20,
      Math.round(optimizedMonthlyBill * combinedFactor * 100) / 100
    );
    const monthlySaved = Math.max(0, currentMonthlyBill - simulatedMonthly);
    const annualSaved = Math.round(monthlySaved * 12);
    const percentSaved =
      currentMonthlyBill > 0
        ? Math.round((monthlySaved / currentMonthlyBill) * 100)
        : 0;
    const co2SavedKg = Math.round(
      kwhUsed * (efficiencyCut / 100 + (plan === "solar" ? 0.35 : 0.05)) * 0.42 * 12
    );

    return {
      simulatedMonthly,
      annualSaved,
      percentSaved,
      co2SavedKg,
      chartData: [
        {
          name: t.currentBar,
          monthly: Math.round(currentMonthlyBill),
          color: darkMode ? "#52525b" : "#94a3b8",
        },
        {
          name: t.switchBar,
          monthly: Math.round(optimizedMonthlyBill),
          color: "#d97706",
        },
        {
          name: t.whatIfBar,
          monthly: Math.round(simulatedMonthly),
          color: "#059669",
        },
      ],
    };
  }, [
    currentMonthlyBill,
    optimizedMonthlyBill,
    kwhUsed,
    peakShift,
    efficiencyCut,
    plan,
    darkMode,
    t.currentBar,
    t.switchBar,
    t.whatIfBar,
  ]);

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  const peakPct = (peakShift / 60) * 100;
  const effPct = (efficiencyCut / 30) * 100;

  return (
    <section className={`rounded-2xl border p-6 sm:p-7 ${cardClass}`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#053b2c] text-emerald-300">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 text-lg font-bold">
              {t.title}
              <InfoTip darkMode={darkMode} text={t.tip} />
            </h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_CONFIG.map((cfg, idx) => (
            <button
              key={t.presets[idx]}
              type="button"
              onClick={() => {
                setPlan(cfg.plan);
                setPeakShift(cfg.peak);
                setEfficiencyCut(cfg.eff);
              }}
              className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                darkMode
                  ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500 hover:text-emerald-400"
                  : "border-zinc-200 bg-stone-50 text-zinc-700 hover:border-emerald-600 hover:text-emerald-700"
              }`}
            >
              <Sparkles className="h-3 w-3 text-emerald-500" />
              {t.presets[idx]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-5 lg:col-span-6">
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider opacity-70">
              {t.step1}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(PLAN_FACTORS) as PlanType[]).map((key) => {
                const active = plan === key;
                const meta = t.plans[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlan(key)}
                    className={`rounded-xl border p-3 text-start transition ${
                      active
                        ? "border-[#053b2c] bg-[#053b2c] text-white shadow-sm"
                        : darkMode
                        ? "border-zinc-800 bg-zinc-950 hover:border-emerald-500/60"
                        : "border-zinc-200 bg-stone-50 hover:border-emerald-500"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span>{meta.label}</span>
                      {!active && <InfoTip darkMode={darkMode} text={meta.tip} />}
                    </div>
                    <div className={`mt-1 text-[10px] ${active ? "text-emerald-200" : "opacity-65"}`}>
                      {meta.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slider 1 */}
          <div
            className={`rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
            }`}
          >
            <div className="mb-3 flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                {t.step2}
                <InfoTip darkMode={darkMode} text={t.peakTip} />
              </span>
              <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                {peakShift}%
              </span>
            </div>
            <input
              type="range"
              dir="ltr"
              min={0}
              max={60}
              value={peakShift}
              onChange={(e) => setPeakShift(Number(e.target.value))}
              aria-label={t.step2}
              style={{
                background: `linear-gradient(to right, #059669 0%, #059669 ${peakPct}%, ${
                  darkMode ? "#27272a" : "#d4d4d8"
                } ${peakPct}%)`,
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-full accent-emerald-600"
            />
            <div className="mt-2 flex justify-between text-[10px] opacity-65">
              <span>{t.peakMarks[0]}</span>
              <span>{t.peakMarks[1]}</span>
              <span>{t.peakMarks[2]}</span>
            </div>
          </div>

          {/* Slider 2 */}
          <div
            className={`rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
            }`}
          >
            <div className="mb-3 flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                {t.step3}
                <InfoTip darkMode={darkMode} text={t.effTip} />
              </span>
              <span className="rounded-md bg-amber-500 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-950">
                -{efficiencyCut}%
              </span>
            </div>
            <input
              type="range"
              dir="ltr"
              min={0}
              max={30}
              value={efficiencyCut}
              onChange={(e) => setEfficiencyCut(Number(e.target.value))}
              aria-label={t.step3}
              style={{
                background: `linear-gradient(to right, #d97706 0%, #059669 ${effPct}%, ${
                  darkMode ? "#27272a" : "#d4d4d8"
                } ${effPct}%)`,
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-full accent-amber-500"
            />
            <div className="mt-2 flex justify-between text-[10px] opacity-65">
              <span>{t.effMarks[0]}</span>
              <span>{t.effMarks[1]}</span>
              <span>{t.effMarks[2]}</span>
            </div>
          </div>
        </div>

        {/* Live Outcomes + Chart */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="grid grid-cols-3 gap-3">
            <div
              className={`rounded-xl border p-3.5 ${
                darkMode
                  ? "border-emerald-800/80 bg-[#053b2c]/45"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-600">
                <TrendingDown className="h-3.5 w-3.5" /> {t.savedYr}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {currency}
                {sim.annualSaved}
              </div>
              <div className="text-[10px] font-semibold text-emerald-600">
                {sim.percentSaved}% {t.lowerBill}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-600">
                <Zap className="h-3.5 w-3.5" /> {t.newMo}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {currency}
                {sim.simulatedMonthly.toFixed(0)}
              </div>
              <div className="text-[10px] opacity-65">
                {t.fromPrefix} {currency}
                {Math.round(currentMonthlyBill)}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-teal-600">
                <Leaf className="h-3.5 w-3.5" /> {t.co2Cut}
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {sim.co2SavedKg}kg
              </div>
              <div className="text-[10px] opacity-65">{t.perYear}</div>
            </div>
          </div>

          <div
            dir="ltr"
            className={`h-60 w-full rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
            }`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sim.chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#27272a" : "#e4e4e7"} />
                <XAxis dataKey="name" stroke={darkMode ? "#a1a1aa" : "#71717a"} fontSize={12} />
                <YAxis
                  stroke={darkMode ? "#a1a1aa" : "#71717a"}
                  fontSize={12}
                  tickFormatter={(v) => `${currency}${v}`}
                />
                <Tooltip
                  formatter={(value) => [`${currency}${value}/mo`, t.monthlyTooltip]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: darkMode ? "1px solid #27272a" : "1px solid #e4e4e7",
                    backgroundColor: darkMode ? "#090f11" : "#ffffff",
                    color: darkMode ? "#f4f4f5" : "#18181b",
                  }}
                />
                <Bar dataKey="monthly" radius={[8, 8, 0, 0]}>
                  {sim.chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}