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

interface WhatIfSimulatorProps {
  currency: string;
  currentMonthlyBill: number;
  optimizedMonthlyBill: number;
  kwhUsed: number;
  darkMode: boolean;
}

type PlanType = "flat" | "tou" | "solar";

const PLAN_OPTIONS: Record<
  PlanType,
  { label: string; factor: number; desc: string; tip: string }
> = {
  flat: {
    label: "Flat Fixed",
    factor: 1.0,
    desc: "Same rate 24/7",
    tip: "Predictable pricing all day—best if your home runs heavy AC during afternoon hours.",
  },
  tou: {
    label: "Time-of-Use",
    factor: 0.91,
    desc: "Cheap nights",
    tip: "Lower rates late at night and early morning—great if you shift laundry, boiler, or EV charging.",
  },
  solar: {
    label: "Green Solar",
    factor: 0.87,
    desc: "Lowest + clean",
    tip: "Competitive renewable tariff that cuts both your monthly bill and carbon footprint.",
  },
};

const PRESETS: { label: string; plan: PlanType; peak: number; eff: number }[] = [
  { label: "No Habit Change", plan: "flat", peak: 0, eff: 0 },
  { label: "Balanced Home", plan: "tou", peak: 30, eff: 10 },
  { label: "Max Saver", plan: "solar", peak: 55, eff: 22 },
];

export default function WhatIfSimulator({
  currency,
  currentMonthlyBill,
  optimizedMonthlyBill,
  kwhUsed,
  darkMode,
}: WhatIfSimulatorProps) {
  const [peakShift, setPeakShift] = useState(25);
  const [efficiencyCut, setEfficiencyCut] = useState(10);
  const [plan, setPlan] = useState<PlanType>("tou");

  const sim = useMemo(() => {
    const planMeta = PLAN_OPTIONS[plan];
    const peakBonus = plan === "tou" ? peakShift * 0.0028 : peakShift * 0.001;
    const effCut = efficiencyCut * 0.0075;
    const combinedFactor = Math.max(0.55, planMeta.factor - peakBonus - effCut);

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
          name: "Current Bill",
          monthly: Math.round(currentMonthlyBill),
          color: darkMode ? "#52525b" : "#94a3b8",
        },
        {
          name: "Plan Switch",
          monthly: Math.round(optimizedMonthlyBill),
          color: "#f59e0b",
        },
        {
          name: "Your What-If",
          monthly: Math.round(simulatedMonthly),
          color: "#10b981",
        },
      ],
    };
  }, [currentMonthlyBill, optimizedMonthlyBill, kwhUsed, peakShift, efficiencyCut, plan, darkMode]);

  const cardClass = darkMode
    ? "border-zinc-800 bg-zinc-900/90 text-zinc-100"
    : "border-zinc-200 bg-white text-zinc-900 shadow-sm";

  const peakPct = (peakShift / 60) * 100;
  const effPct = (efficiencyCut / 30) * 100;

  return (
    <section className={`rounded-2xl border p-6 sm:p-7 ${cardClass}`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 text-lg font-bold">
              What-If Tariff Simulator
              <InfoTip
                darkMode={darkMode}
                text="Test how switching plans or moving heavy appliances to cheaper hours changes your real yearly bill."
              />
            </h3>
            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
              Pick a quick preset or drag the sliders below
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setPlan(p.plan);
                setPeakShift(p.peak);
                setEfficiencyCut(p.eff);
              }}
              className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                darkMode
                  ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-emerald-500 hover:text-emerald-400"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-emerald-600 hover:text-emerald-700"
              }`}
            >
              <Sparkles className="h-3 w-3 text-emerald-500" />
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-5 lg:col-span-6">
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider opacity-70">
              1. Plan Type
              <InfoTip
                darkMode={darkMode}
                text="Choose whether you want one flat rate all day or lower night-time pricing."
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(PLAN_OPTIONS) as PlanType[]).map((key) => {
                const active = plan === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlan(key)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                        : darkMode
                        ? "border-zinc-800 bg-zinc-950 hover:border-emerald-500/60"
                        : "border-zinc-200 bg-zinc-50 hover:border-emerald-500"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span>{PLAN_OPTIONS[key].label}</span>
                      {!active && (
                        <InfoTip darkMode={darkMode} text={PLAN_OPTIONS[key].tip} />
                      )}
                    </div>
                    <div className={`mt-1 text-[10px] ${active ? "text-emerald-100" : "opacity-65"}`}>
                      {PLAN_OPTIONS[key].desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slider 1 */}
          <div
            className={`rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-zinc-50/70"
            }`}
          >
            <div className="mb-3 flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                2. Shift Appliances Off-Peak
                <InfoTip
                  darkMode={darkMode}
                  text="Run laundry, dishwasher, water boiler, or EV charger late at night when rates drop."
                />
              </span>
              <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                {peakShift}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={peakShift}
              onChange={(e) => setPeakShift(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #10b981 0%, #10b981 ${peakPct}%, ${
                  darkMode ? "#27272a" : "#d4d4d8"
                } ${peakPct}%)`,
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-full accent-emerald-500"
            />
            <div className="mt-2 flex justify-between text-[10px] opacity-60">
              <span>0% (No change)</span>
              <span>30% (Laundry + Boiler)</span>
              <span>60% (Max shift)</span>
            </div>
          </div>

          {/* Slider 2 */}
          <div
            className={`rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-zinc-50/70"
            }`}
          >
            <div className="mb-3 flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5">
                3. Everyday Efficiency Cut
                <InfoTip
                  darkMode={darkMode}
                  text="Simple habits like raising AC 1–2°C, using LEDs, and turning off standby devices."
                />
              </span>
              <span className="rounded-md bg-amber-500 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-950">
                -{efficiencyCut}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              value={efficiencyCut}
              onChange={(e) => setEfficiencyCut(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #f59e0b 0%, #10b981 ${effPct}%, ${
                  darkMode ? "#27272a" : "#d4d4d8"
                } ${effPct}%)`,
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-full accent-amber-500"
            />
            <div className="mt-2 flex justify-between text-[10px] opacity-60">
              <span>0% (Same usage)</span>
              <span>15% (1°C AC tweak)</span>
              <span>30% (Deep save)</span>
            </div>
          </div>
        </div>

        {/* Live Outcomes + Chart */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="grid grid-cols-3 gap-3">
            <div
              className={`rounded-xl border p-3.5 ${
                darkMode ? "border-emerald-900 bg-emerald-950/35" : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-600">
                <TrendingDown className="h-3.5 w-3.5" /> Saved/yr
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {currency}
                {sim.annualSaved}
              </div>
              <div className="text-[10px] font-semibold text-emerald-600">
                {sim.percentSaved}% lower bill
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                darkMode ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-zinc-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-500">
                <Zap className="h-3.5 w-3.5" /> New/mo
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {currency}
                {sim.simulatedMonthly.toFixed(0)}
              </div>
              <div className="text-[10px] opacity-60">
                from {currency}
                {Math.round(currentMonthlyBill)}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                darkMode ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-zinc-50"
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-500">
                <Leaf className="h-3.5 w-3.5" /> CO₂ Cut
              </div>
              <div className="mt-1 font-mono text-xl font-black tabular-nums">
                {sim.co2SavedKg}kg
              </div>
              <div className="text-[10px] opacity-60">per year</div>
            </div>
          </div>

          <div
            className={`h-60 w-full rounded-xl border p-4 ${
              darkMode ? "border-zinc-800 bg-zinc-950" : "border-zinc-200 bg-zinc-50/70"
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
                  formatter={(value) => [`${currency}${value}/mo`, "Monthly"]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: darkMode ? "1px solid #27272a" : "1px solid #e4e4e7",
                    backgroundColor: darkMode ? "#09090b" : "#ffffff",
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