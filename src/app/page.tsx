"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Zap,
  ShieldAlert,
  TrendingDown,
  Volume2,
  VolumeX,
  Contrast,
  Type,
  Copy,
  Check,
  Sparkles,
  FileText,
  Mail,
  CheckCircle2,
  Upload,
  Brain,
  Globe,
  ScanEye,
  MessageSquareText,
  ArrowRight,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { SAMPLE_BILLS } from "@/lib/sampleBills";
import type { AnalysisResult } from "@/app/api/analyze/route";

const PIPELINE_STEPS = [
  { label: "Vision Extract", sub: "Nemotron 3.5 Super VL", icon: ScanEye },
  { label: "ML Anomaly Model", sub: "Scoring & 12-mo Forecast", icon: Brain },
  { label: "Live Rate Search", sub: "Tavily Web Research", icon: Globe },
  { label: "Deep Tariff Audit", sub: "Nemotron 3 Ultra 550B", icon: ShieldAlert },
  { label: "Accessible Action", sub: "Nemotron 3.5 Lightning", icon: MessageSquareText },
];

export default function Home() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function animatePipeline() {
    for (let i = 0; i < PIPELINE_STEPS.length; i++) {
      setActiveStep(i);
      await new Promise((r) => setTimeout(r, 320));
    }
  }

  async function runAudit(billId: string) {
    setSelectedId(billId);
    setUploadedName(null);
    setLoading(true);
    setResult(null);
    setErrorMsg(null);
    setCopied(false);

    try {
      await animatePipeline();
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong. Please try again.");
      } else {
        setResult(data as AnalysisResult);
      }
    } catch {
      setErrorMsg("Network error—please make sure the local server is running.");
    } finally {
      setActiveStep(-1);
      setLoading(false);
    }
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("Please upload a PNG or JPG image under 4 MB to keep AI calls fast and low-cost.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.split(",")[1];
      setSelectedId("uploaded-bill");
      setUploadedName(file.name);
      setLoading(true);
      setResult(null);
      setErrorMsg(null);
      setCopied(false);

      try {
        await animatePipeline();
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            imageMime: file.type || "image/png",
            fileName: file.name,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Could not analyze this image. Please try again.");
        } else {
          setResult(data as AnalysisResult);
        }
      } catch {
        setErrorMsg("Network error while uploading the bill image.");
      } finally {
        setActiveStep(-1);
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  }

  function toggleReadAloud() {
    if (!result || typeof window === "undefined") return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(result.plainEnglishSummary);
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  async function copyEmail() {
    if (!result) return;
    await navigator.clipboard.writeText(result.disputeEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const cardClass = highContrast
    ? "border-yellow-400 bg-zinc-950 text-white"
    : "border-slate-200/80 bg-white/90 text-slate-900 shadow-sm backdrop-blur";

  const riskColor =
    result?.anomalyLabel === "High"
      ? "text-rose-500"
      : result?.anomalyLabel === "Moderate"
      ? "text-amber-500"
      : "text-emerald-500";

  const sym = result?.currency || "$";

  return (
    <main
      className={`min-h-screen transition-colors duration-300 ${
        highContrast
          ? "bg-black text-white"
          : "bg-[radial-gradient(ellipse_at_top,_#ecfdf5_0%,_#f8fafc_45%,_#f1f5f9_100%)] text-slate-900"
      } ${largeText ? "text-lg" : "text-base"}`}
    >
      {/* Glass Top Navigation */}
      <header
        className={`sticky top-0 z-20 border-b backdrop-blur-md ${
          highContrast
            ? "border-yellow-400 bg-black/95"
            : "border-slate-200/70 bg-white/80"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <button
            onClick={() => {
              setResult(null);
              setSelectedId(null);
              setUploadedName(null);
              setErrorMsg(null);
            }}
            className="flex items-center gap-3 text-left"
          >
            <motion.div
              whileHover={{ rotate: 10, scale: 1.05 }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25"
            >
              <Zap className="h-5 w-5" />
            </motion.div>
            <div>
              <h1 className="text-lg font-extrabold leading-none tracking-tight">
                WattWise
              </h1>
              <p
                className={`mt-0.5 text-[11px] font-medium ${
                  highContrast ? "text-yellow-300" : "text-slate-500"
                }`}
              >
                Hybrid ML + NVIDIA Nemotron Bill Auditor
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setHighContrast((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                highContrast
                  ? "border-yellow-400 bg-yellow-400 text-black"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Contrast className="h-3.5 w-3.5" />
              High Contrast
            </button>
            <button
              onClick={() => setLargeText((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                largeText
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : highContrast
                  ? "border-white text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              Large Text
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mb-10 text-center"
        >
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Free, Multilingual (incl. Hebrew) &amp; Accessible • Nebius Token Factory
          </div>
          <h2 className="text-4xl font-black tracking-tight sm:text-5xl">
            Stop silently overpaying{" "}
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              on your electricity bill.
            </span>
          </h2>
          <p
            className={`mx-auto mt-4 max-w-2xl text-base leading-relaxed ${
              highContrast ? "text-slate-200" : "text-slate-600"
            }`}
          >
            Upload a real bill image in any language (English, Hebrew, etc.)—or
            click a sample below—to watch our 5-stage AI &amp; ML pipeline spot
            hidden fees, forecast 12-month costs, and write a dispute email.
          </p>
        </motion.section>

        {/* Drag & Drop Upload Zone */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="mb-6"
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`group cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragActive
                ? "scale-[1.01] border-emerald-500 bg-emerald-50"
                : highContrast
                ? "border-yellow-400/70 bg-zinc-950 hover:border-yellow-400"
                : "border-slate-300 bg-white/70 hover:border-emerald-400 hover:bg-emerald-50/40"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 transition group-hover:scale-110">
              <Upload className="h-5 w-5" />
            </div>
            <p className="mt-3 font-bold">
              {uploadedName
                ? `Uploaded: ${uploadedName}`
                : "Drop a bill screenshot or photo (PNG, JPG, WebP • max 4 MB)"}
            </p>
            <p
              className={`mt-1 text-xs ${
                highContrast ? "text-slate-300" : "text-slate-500"
              }`}
            >
              Supports English &amp; Hebrew (RTL) bills with automatic ₪ / $ / € / £ detection.
            </p>
          </div>
        </motion.section>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Sample Bill Cards */}
        <section className="mb-10 grid gap-4 md:grid-cols-3">
          {SAMPLE_BILLS.map((bill, idx) => {
            const active = selectedId === bill.id && !uploadedName;
            return (
              <motion.button
                key={bill.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.12 + idx * 0.06 }}
                whileHover={{ y: -4, transition: { duration: 0.15 } }}
                whileTap={{ scale: 0.98 }}
                onClick={() => runAudit(bill.id)}
                disabled={loading}
                className={`rounded-2xl border p-5 text-left transition ${
                  highContrast
                    ? active
                      ? "border-yellow-400 bg-zinc-900"
                      : "border-zinc-700 bg-black hover:border-yellow-400"
                    : active
                    ? "border-emerald-500 bg-emerald-50/80 shadow-md shadow-emerald-500/10"
                    : "border-slate-200 bg-white shadow-sm hover:border-emerald-400 hover:shadow-md"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <FileText className="h-4 w-4" />
                  </div>
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                    ${bill.totalAmount.toFixed(2)}
                  </span>
                </div>
                <h3 className="mt-3.5 font-bold">{bill.title}</h3>
                <p
                  className={`mt-1 text-sm ${
                    highContrast ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {bill.subtitle}
                </p>
                <div className="mt-4 flex items-center gap-1 text-xs font-bold text-emerald-600">
                  Run AI Audit <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </motion.button>
            );
          })}
        </section>

        {/* Animated 5-Stage Pipeline */}
        <AnimatePresence>
          {loading && (
            <motion.section
              key="loader"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className={`mb-10 rounded-3xl border p-6 ${cardClass}`}
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5 font-bold">
                  <span className="relative flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                  </span>
                  Running WattWise 5-Stage Hybrid Pipeline...
                </div>
                <span className="text-xs font-semibold text-emerald-600">
                  Step {Math.min(activeStep + 1, 5)} / 5
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-5">
                {PIPELINE_STEPS.map((step, i) => {
                  const Icon = step.icon;
                  const done = i < activeStep;
                  const current = i === activeStep;
                  return (
                    <motion.div
                      key={step.label}
                      animate={{ scale: current ? 1.04 : 1 }}
                      className={`rounded-2xl border p-3.5 transition ${
                        done || current
                          ? "border-emerald-500 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20"
                          : highContrast
                          ? "border-zinc-700 text-zinc-400"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      <Icon className="mb-2 h-5 w-5" />
                      <div className="text-xs font-bold">{step.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-85">
                        {step.sub}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Results Dashboard */}
        <AnimatePresence>
          {result && !loading && (
            <motion.div
              key={`${result.bill.id}-${uploadedName || "sample"}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="space-y-6"
            >
              {/* Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span
                    className={`rounded-full px-3 py-1 ${
                      result.mode === "live"
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-800 text-white"
                    }`}
                  >
                    {result.mode === "live"
                      ? "LIVE: Nebius Token Factory"
                      : "Demo Mode (Ready for Live API Key)"}
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-700">
                    Language: {result.detectedLanguage}
                  </span>
                  <span className="opacity-70">
                    {result.bill.provider} • {result.bill.period}
                  </span>
                </div>
                <button
                  onClick={() => runAudit(result.bill.id)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Re-run audit
                </button>
              </div>

              {result.note && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                  {result.note}
                </div>
              )}

              {/* KPI Cards */}
              <section className="grid gap-4 sm:grid-cols-3">
                <motion.div
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl border p-6 ${cardClass}`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600">
                    <TrendingDown className="h-4 w-4" />
                    Annual Savings
                  </div>
                  <div className="mt-2 text-4xl font-black tracking-tight">
                    {sym}
                    {result.annualSavings.toFixed(0)}
                    <span className="text-base font-semibold opacity-60">
                      /yr
                    </span>
                  </div>
                  <p className="mt-1 text-xs opacity-70">
                    ~{sym}
                    {result.monthlySavings.toFixed(2)} saved every month
                  </p>
                </motion.div>

                <motion.div
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl border p-6 ${cardClass}`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600">
                    <ShieldAlert className="h-4 w-4" />
                    ML Anomaly Score
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className={`text-4xl font-black ${riskColor}`}>
                      {result.anomalyScore}
                    </span>
                    <span className="text-base font-semibold opacity-60">
                      / 100
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${result.anomalyScore}%` }}
                      transition={{ duration: 0.7 }}
                      className={`h-full rounded-full ${
                        result.anomalyLabel === "High"
                          ? "bg-rose-500"
                          : result.anomalyLabel === "Moderate"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                    />
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ y: -2 }}
                  className={`rounded-2xl border p-6 ${cardClass}`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
                    <FileText className="h-4 w-4" />
                    Disputable Fees
                  </div>
                  <div className="mt-2 text-4xl font-black tracking-tight">
                    {sym}
                    {result.disputableTotal.toFixed(2)}
                  </div>
                  <p className="mt-1 text-xs opacity-70">
                    {result.bill.lineItems.filter((i) => i.disputable).length}{" "}
                    optional/hidden charges flagged
                  </p>
                </motion.div>
              </section>

              {/* Accessible Plain-English Summary */}
              <section
                className={`rounded-2xl border p-6 ${
                  highContrast
                    ? "border-yellow-400 bg-zinc-950"
                    : "border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-extrabold">
                    Plain-English Summary
                  </h3>
                  <button
                    onClick={toggleReadAloud}
                    className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    {speaking ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    {speaking ? "Stop Audio" : "Read Aloud (Free)"}
                  </button>
                </div>
                <p className="mt-3 leading-relaxed">
                  {result.plainEnglishSummary}
                </p>
              </section>

              {/* Interactive Recharts 12-Month Forecast */}
              <section className={`rounded-2xl border p-6 ${cardClass}`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold">
                      12-Month ML Spend Forecast
                    </h3>
                    <p className="text-xs opacity-65">
                      Hover any month to compare your current rate vs. optimized plan
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-semibold">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      Current Plan
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      Optimized Plan
                    </span>
                  </div>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={result.forecast}>
                      <defs>
                        <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorOpt" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={highContrast ? "#333" : "#e2e8f0"}
                      />
                      <XAxis
                        dataKey="month"
                        stroke={highContrast ? "#facc15" : "#64748b"}
                        fontSize={12}
                      />
                      <YAxis
                        stroke={highContrast ? "#facc15" : "#64748b"}
                        fontSize={12}
                        tickFormatter={(v) => `${sym}${v}`}
                      />
                      <Tooltip
                        formatter={(value) => [`${sym}${value}`, ""]}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          color: "#0f172a",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="current"
                        name="Current Plan"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        fill="url(#colorCurrent)"
                      />
                      <Area
                        type="monotone"
                        dataKey="optimized"
                        name="Optimized Plan"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#colorOpt)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* Line Items & Ready-to-Send Email */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className={`rounded-2xl border p-6 ${cardClass}`}>
                  <h3 className="mb-4 text-lg font-extrabold">
                    Flagged Line Items
                  </h3>
                  <ul className="space-y-3">
                    {result.bill.lineItems.map((item) => (
                      <li
                        key={item.label}
                        className={`rounded-xl border p-3.5 ${
                          item.disputable
                            ? highContrast
                              ? "border-yellow-400 bg-black"
                              : "border-rose-200 bg-rose-50/70"
                            : highContrast
                            ? "border-zinc-700"
                            : "border-slate-100 bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span>{item.label}</span>
                          <span>
                            {sym}
                            {item.amount.toFixed(2)}
                          </span>
                        </div>
                        {item.note && (
                          <p className="mt-1 text-xs opacity-80">{item.note}</p>
                        )}
                      </li>
                    ))}
                  </ul>

                  <h4 className="mt-6 text-sm font-extrabold">
                    Action Checklist
                  </h4>
                  <ul className="mt-2.5 space-y-2 text-sm">
                    {result.actionChecklist.map((step) => (
                      <li key={step} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className={`rounded-2xl border p-6 ${cardClass}`}>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-extrabold">
                      <Mail className="h-5 w-5 text-emerald-600" />
                      Ready-to-Send Dispute Email
                    </div>
                    <button
                      onClick={copyEmail}
                      className="flex items-center gap-1.5 rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-bold transition hover:bg-slate-100 hover:text-black"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "Copied!" : "Copy Email"}
                    </button>
                  </div>
                  <pre
                    className={`whitespace-pre-wrap rounded-xl p-4 font-sans text-sm leading-relaxed ${
                      highContrast
                        ? "bg-black text-white"
                        : "bg-slate-50 text-slate-800"
                    }`}
                  >
                    {result.disputeEmail}
                  </pre>
                </section>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}