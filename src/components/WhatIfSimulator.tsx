"use client";

import { useState, useMemo } from "react";
import { Sliders, Leaf, Zap, TrendingDown } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface WhatIfSimulatorProps {
  currency: string;
  currentMonthlyBill: number;
  optimizedMonthlyBill: number;
  kwhUsed: number;
  highContrast: boolean;
}

type PlanType = "flat" | "tou" | "solar";

const PLAN_MULTIPLIERS: Record<PlanType, { label: string; factor: number; desc: string }> = {
  flat: { label: "Flat Fixed", factor: 1.0, desc: "Predictable rate all day" },
  tou: { label: "Time-of-Use", factor: 0.91, desc: "Cheap off-peak nights" },
  solar: { label: "Green Solar", factor: 0.87, desc: "Lowest rate + cleaner mix" },
};

export default function WhatIfSimulator({
  currency,
  currentMonthlyBill,
  optimizedMonthlyBill,
  kwhUsed,
  highContrast,
}: WhatIfSimulatorProps) {
  const [peakShift, setPeakShift] = useState(25);
  const [efficiencyCut, setEfficiencyCut] = useState(10);
  const [plan, setPlan] = useState<PlanType>("tou");

  const sim = useMemo(() => {
    const planMeta = PLAN_MULTIPLIERS[plan];
    const peakBonus = plan === "tou" ? peakShift * 0.0028 : peakShift * 0.001;
    const effCut = efficiencyCut * 0.0075;
    const combinedFactor = Math.max(0.55, planMeta.factor - peakBonus - effCut);

    const simulatedMonthly = Math.max(
      20,
      Math.round(optimizedMonthlyBill * combinedFactor * 100) / 100
    );
    const monthlySaved = Math.max(0, currentMonthlyBill - simulatedMonthly);
    const annualSaved = Math.round(monthlySaved * 12);
    const co2SavedKg = Math.round(kwhUsed * (efficiencyCut / 100 + (plan === "solar" ? 0.35 : 0.05)) * 0.42 * 12);

    return {
      simulatedMonthly,
      annualSaved,
      co2SavedKg,
      chartData: [
        { name: "Current Bill", monthly: Math.round(currentMonthlyBill) },
        { name: "Plan Switch", monthly: Math.round(optimizedMonthlyBill) },
        { name: "Your What-If", monthly: Math.round(simulatedMonthly) },
      ],
    };
  }, [currentMonthlyBill, optimizedMonthlyBill, kwhUsed, peakShift, efficiencyCut, plan]);

  const cardClass = highContrast
    ? "border-yellow-400 bg-zinc-950 text-white"
    : "border-slate-200/80 bg-white/90 text-slate-900 shadow-sm backdrop-blur";

  return (
    <section className={`rounded-2xl border p-6 ${cardClass}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold leading-tight">
              Interactive &ldquo;What-If&rdquo; Tariff Simulator
            </h3>
            <p className="text-xs opacity-65">
              Drag the sliders to test shifting AC, laundry, or EV charging off-peak
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
          Live ML Projection
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Controls */}
        <div className="space-y-5">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider opacity-70">
              Tariff Strategy
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(PLAN_MULTIPLIERS) as PlanType[]).map((key) => {
                const active = plan === key;
                return (
                  <button
                    key={key}
                    onClick={() => setPlan(key)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                        : highContrast
                        ? "border-zinc-700 hover:border-yellow-400"
                        : "border-slate-200 hover:border-emerald-400"
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {PLAN_MULTIPLIERS[key].label}
                    </div>
                    <div className="mt-0.5 text-[10px] opacity-80">
                      {PLAN_MULTIPLIERS[key].desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span>Shift Appliances to Off-Peak Hours</span>
              <span className="text-emerald-600">{peakShift}% shifted</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={peakShift}
              onChange={(e) => setPeakShift(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span>Usage Efficiency Cut (Thermostat / Standby)</span>
              <span className="text-emerald-600">{efficiencyCut}% lower</span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              value={efficiencyCut}
              onChange={(e) => setEfficiencyCut(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className={`rounded-xl border p-3 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50"}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-600">
                <TrendingDown className="h-3 w-3" /> Yearly
              </div>
              <div className="mt-1 text-lg font-black">
                {currency}
                {sim.annualSaved}
              </div>
            </div>
            <div className={`rounded-xl border p-3 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50"}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-600">
                <Zap className="h-3 w-3" /> New/mo
              </div>
              <div className="mt-1 text-lg font-black">
                {currency}
                {sim.simulatedMonthly.toFixed(0)}
              </div>
            </div>
            <div className={`rounded-xl border p-3 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50"}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-teal-600">
                <Leaf className="h-3 w-3" /> CO₂/yr
              </div>
              <div className="mt-1 text-lg font-black">{sim.co2SavedKg}kg</div>
            </div>
          </div>
        </div>

        {/* Live Bar Chart */}
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sim.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={highContrast ? "#333" : "#e2e8f0"} />
              <XAxis dataKey="name" stroke={highContrast ? "#facc15" : "#64748b"} fontSize={12} />
              <YAxis
                stroke={highContrast ? "#facc15" : "#64748b"}
                fontSize={12}
                tickFormatter={(v) => `${currency}${v}`}
              />
              <Tooltip
                formatter={(value) => [`${currency}${value}/mo`, "Estimated"]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  color: "#0f172a",
                }}
              />
              <Bar dataKey="monthly" fill="#10b981" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}