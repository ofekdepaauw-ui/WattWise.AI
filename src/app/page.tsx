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
  ArrowLeft,
  AlertCircle,
  LayoutDashboard,
  Receipt,
  Sliders,
  Send,
  ExternalLink,
} from "lucide-react";
import { SAMPLE_BILLS } from "@/lib/sampleBills";
import type { AnalysisResult } from "@/app/api/analyze/route";
import WhatIfSimulator from "@/components/WhatIfSimulator";
import TransparencyPanel from "@/components/TransparencyPanel";

type TabId = "overview" | "fees" | "simulator" | "action";

const PIPELINE_STEPS = [
  { label: "Vision Extract", sub: "Nemotron 3.5 Super VL", icon: ScanEye },
  { label: "ML Anomaly Model", sub: "Scoring & 12-mo Forecast", icon: Brain },
  { label: "Live Rate Search", sub: "Tavily Web Research", icon: Globe },
  { label: "Deep Tariff Audit", sub: "Nemotron 3 Ultra 550B", icon: ShieldAlert },
  { label: "Accessible Action", sub: "Nemotron 3.5 Lightning", icon: MessageSquareText },
];

const TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview & Forecast", icon: LayoutDashboard },
  { id: "fees", label: "Flagged Fees", icon: Receipt },
  { id: "simulator", label: "What-If Simulator", icon: Sliders },
  { id: "action", label: "Dispute & Sources", icon: Send },
];

export default function Home() {
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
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
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  function resetToHome() {
    if (typeof window !== "undefined") window.speechSynthesis.cancel();
    setSpeaking(false);
    setResult(null);
    setUploadedName(null);
    setErrorMsg(null);
    setActiveTab("overview");
  }

  async function runAudit(billId: string) {
    setUploadedName(null);
    setLoading(true);
    setResult(null);
    setErrorMsg(null);
    setCopied(false);
    setActiveTab("overview");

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
      setErrorMsg("Network error—please make sure the server is running.");
    } finally {
      setActiveStep(-1);
      setLoading(false);
    }
  }

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("Please upload a PNG or JPG image under 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.split(",")[1];
      setUploadedName(file.name);
      setLoading(true);
      setResult(null);
      setErrorMsg(null);
      setCopied(false);
      setActiveTab("overview");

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
          setErrorMsg(data.error || "Could not analyze this image.");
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
    : "border-slate-200/80 bg-white/95 text-slate-900 shadow-sm";

  const sym = result?.currency || "$";
  const riskColor =
    result?.anomalyLabel === "High"
      ? "text-rose-500"
      : result?.anomalyLabel === "Moderate"
      ? "text-amber-500"
      : "text-emerald-500";

  const mailtoHref = result
    ? `mailto:?subject=${encodeURIComponent(
        `Account Billing Review - ${result.bill.provider}`
      )}&body=${encodeURIComponent(result.disputeEmail)}`
    : "#";

  return (
    <main
      className={`min-h-screen transition-colors duration-300 ${
        highContrast
          ? "bg-black text-white"
          : "bg-[radial-gradient(ellipse_at_top,_#ecfdf5_0%,_#f8fafc_48%,_#eef2f6_100%)] text-slate-900"
      } ${largeText ? "text-lg" : "text-base"}`}
    >
      {/* Sleek Sticky Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          highContrast
            ? "border-yellow-400 bg-black/95"
            : "border-slate-200/70 bg-white/85"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3.5">
          <button onClick={resetToHome} className="flex items-center gap-3 text-left">
            <motion.div
              whileHover={{ rotate: 10, scale: 1.06 }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25"
            >
              <Zap className="h-5 w-5" />
            </motion.div>
            <div>
              <span className="block text-lg font-extrabold leading-none tracking-tight">
                WattWise
              </span>
              <span
                className={`mt-0.5 block text-[11px] font-medium ${
                  highContrast ? "text-yellow-300" : "text-slate-500"
                }`}
              >
                AI &amp; ML Electricity Bill Watchdog
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {result && !loading && (
              <button
                onClick={resetToHome}
                className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  highContrast
                    ? "border-yellow-400 text-yellow-300 hover:bg-zinc-900"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                New Audit
              </button>
            )}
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
        {/* Error Banner */}
        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* VIEW 1: CLEAN LANDING & INTAKE (shown when no audit is open) */}
        {!result && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <section className="mx-auto mb-10 max-w-3xl text-center">
              <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Free • Multilingual (English &amp; Hebrew) • Nebius Token Factory
              </div>
              <h2 className="text-4xl font-black tracking-tight sm:text-5xl">
                Understand your bill.{" "}
                <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
                  Keep your money.
                </span>
              </h2>
              <p
                className={`mt-4 text-base leading-relaxed ${
                  highContrast ? "text-slate-200" : "text-slate-600"
                }`}
              >
                Drop a photo of your electricity bill—or click a realistic sample—to
                detect hidden fees, run ML anomaly &amp; 12-month forecasts, and
                generate a ready-to-send dispute email in seconds.
              </p>
            </section>

            {/* Two-Column Focused Intake */}
            <section className="grid gap-6 lg:grid-cols-12">
              {/* Left: Real Bill Upload */}
              <div className="lg:col-span-5">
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
                  className={`group flex h-full min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition ${
                    dragActive
                      ? "scale-[1.01] border-emerald-500 bg-emerald-50"
                      : highContrast
                      ? "border-yellow-400/80 bg-zinc-950 hover:border-yellow-400"
                      : "border-slate-300 bg-white/80 hover:border-emerald-500 hover:bg-emerald-50/40"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 transition group-hover:scale-110">
                    <Upload className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold">
                    Upload Your Electricity Bill
                  </h3>
                  <p
                    className={`mt-2 max-w-xs text-sm ${
                      highContrast ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    Drag &amp; drop a screenshot or photo (PNG, JPG, WebP • max 4 MB).
                    Supports English &amp; Hebrew (₪ / $ / € / £).
                  </p>
                  <span className="mt-5 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white transition group-hover:bg-emerald-600">
                    Choose File
                  </span>
                </div>
              </div>

              {/* Right: 3 Instant Sample Bills */}
              <div className="flex flex-col justify-between gap-3.5 lg:col-span-7">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                    Or Try an Instant 1-Click Demo
                  </span>
                  <span className="text-xs font-semibold text-emerald-600">
                    No upload required
                  </span>
                </div>

                {SAMPLE_BILLS.map((bill, idx) => (
                  <motion.button
                    key={bill.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    whileHover={{ x: 4 }}
                    onClick={() => runAudit(bill.id)}
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-5 text-left transition ${cardClass} hover:border-emerald-500 hover:shadow-md`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="font-bold">{bill.title}</h4>
                        <p
                          className={`mt-0.5 text-sm ${
                            highContrast ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {bill.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
                        ${bill.totalAmount.toFixed(2)}
                      </span>
                      <ArrowRight className="h-4 w-4 text-emerald-600" />
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>

            {/* Clean 3-Step Explainer Strip */}
            <section className="mt-12 grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: ScanEye,
                  title: "1. Vision Extraction",
                  desc: "NVIDIA Nemotron 3.5 Super VL reads tariffs, kWh, and hidden riders in English or Hebrew.",
                },
                {
                  icon: Brain,
                  title: "2. ML Anomaly & Forecast",
                  desc: "Isolation Forest & Gradient Boosting score overcharge risk and project 12-month savings.",
                },
                {
                  icon: Mail,
                  title: "3. Accessible Action",
                  desc: "Tavily verifies live rates while WattWise explains it simply and drafts your dispute email.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`rounded-2xl border p-5 ${cardClass}`}
                  >
                    <Icon className="h-5 w-5 text-emerald-600" />
                    <h4 className="mt-3 text-sm font-extrabold">{item.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed opacity-75">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </section>
          </motion.div>
        )}

        {/* VIEW 2: ANIMATED 5-STAGE PIPELINE LOADER */}
        <AnimatePresence>
          {loading && (
            <motion.section
              key="loader"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className={`mx-auto my-12 max-w-4xl rounded-3xl border p-8 ${cardClass}`}
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3 text-lg font-extrabold">
                  <span className="relative flex h-3.5 w-3.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-emerald-500" />
                  </span>
                  Auditing {uploadedName || "your electricity bill"}...
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Stage {Math.min(activeStep + 1, 5)} of 5
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-5">
                {PIPELINE_STEPS.map((step, i) => {
                  const Icon = step.icon;
                  const active = i <= activeStep;
                  return (
                    <motion.div
                      key={step.label}
                      animate={{ scale: i === activeStep ? 1.04 : 1 }}
                      className={`rounded-2xl border p-4 transition ${
                        active
                          ? "border-emerald-500 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20"
                          : highContrast
                          ? "border-zinc-700 text-zinc-500"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      <Icon className="mb-2.5 h-5 w-5" />
                      <div className="text-xs font-bold">{step.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-85">{step.sub}</div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* VIEW 3: CATEGORIZED AUDIT WORKSPACE */}
        {result && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-6"
          >
            {/* Compact Bill & KPI Summary Banner */}
            <section className={`rounded-3xl border p-6 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/60 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-black">{result.bill.provider}</h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        result.mode === "live"
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-900 text-white"
                      }`}
                    >
                      {result.mode === "live" ? "LIVE Nebius API" : "Smart Demo"}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      {result.detectedLanguage}
                    </span>
                  </div>
                  <p className="mt-1 text-xs opacity-65">
                    {result.bill.period} • {result.bill.kwhUsed} kWh • Current Bill:{" "}
                    {sym}
                    {result.bill.totalAmount.toFixed(2)}
                  </p>
                </div>

                <button
                  onClick={toggleReadAloud}
                  className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking ? "Stop Audio" : "Read Summary Aloud"}
                </button>
              </div>

              {result.note && (
                <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                  {result.note}
                </div>
              )}

              {/* 3 Compact KPIs */}
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div className={`rounded-2xl border p-4 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50/80"}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                    <TrendingDown className="h-4 w-4" /> Est. Annual Savings
                  </div>
                  <div className="mt-1.5 text-3xl font-black">
                    {sym}
                    {result.annualSavings.toFixed(0)}
                    <span className="text-sm font-semibold opacity-60">/yr</span>
                  </div>
                </div>

                <div className={`rounded-2xl border p-4 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50/80"}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600">
                    <ShieldAlert className="h-4 w-4" /> ML Anomaly Score
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className={`text-3xl font-black ${riskColor}`}>
                      {result.anomalyScore}
                    </span>
                    <span className="text-xs font-semibold opacity-65">
                      / 100 ({result.anomalyLabel} Risk)
                    </span>
                  </div>
                </div>

                <div className={`rounded-2xl border p-4 ${highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50/80"}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
                    <Receipt className="h-4 w-4" /> Disputable Fees
                  </div>
                  <div className="mt-1.5 text-3xl font-black">
                    {sym}
                    {result.disputableTotal.toFixed(2)}
                  </div>
                </div>
              </div>
            </section>

            {/* Categorized Tab Bar */}
            <nav
              className={`flex flex-wrap gap-2 rounded-2xl border p-2 ${cardClass}`}
              aria-label="Audit sections"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const badgeCount =
                  tab.id === "fees"
                    ? result.bill.lineItems.filter((i) => i.disputable).length
                    : null;

                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                      isActive
                        ? "text-white"
                        : highContrast
                        ? "text-slate-300 hover:bg-zinc-900"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeTabPill"
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 shadow-sm"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {tab.label}
                      {badgeCount !== null && badgeCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                            isActive
                              ? "bg-white/25 text-white"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Animated Tab Content */}
            <AnimatePresence mode="wait">
              {/* TAB 1: OVERVIEW & FORECAST */}
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <section
                    className={`rounded-2xl border p-6 ${
                      highContrast
                        ? "border-yellow-400 bg-zinc-950"
                        : "border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50"
                    }`}
                  >
                    <h3 className="text-base font-extrabold">
                      Plain-English Summary
                    </h3>
                    <p className="mt-2 leading-relaxed">
                      {result.plainEnglishSummary}
                    </p>
                  </section>

                  <div className="grid gap-6 lg:grid-cols-12">
                    <section className={`rounded-2xl border p-6 lg:col-span-8 ${cardClass}`}>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold">
                            12-Month ML Spend Forecast
                          </h3>
                          <p className="text-xs opacity-65">
                            Hover any month to compare current vs. optimized cost
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                            Current
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            Optimized
                          </span>
                        </div>
                      </div>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={result.forecast}>
                            <defs>
                              <linearGradient id="cCur" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="cOpt" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={highContrast ? "#333" : "#e2e8f0"} />
                            <XAxis dataKey="month" stroke={highContrast ? "#facc15" : "#64748b"} fontSize={12} />
                            <YAxis stroke={highContrast ? "#facc15" : "#64748b"} fontSize={12} tickFormatter={(v) => `${sym}${v}`} />
                            <Tooltip
                              formatter={(v) => [`${sym}${v}`, ""]}
                              contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", color: "#0f172a" }}
                            />
                            <Area type="monotone" dataKey="current" name="Current Plan" stroke="#f43f5e" strokeWidth={2.5} fill="url(#cCur)" />
                            <Area type="monotone" dataKey="optimized" name="Optimized Plan" stroke="#10b981" strokeWidth={2.5} fill="url(#cOpt)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </section>

                    <section className={`flex flex-col justify-between rounded-2xl border p-6 lg:col-span-4 ${cardClass}`}>
                      <div>
                        <h3 className="text-base font-extrabold">Next Steps</h3>
                        <ul className="mt-4 space-y-3 text-sm">
                          {result.actionChecklist.map((step) => (
                            <li key={step} className="flex items-start gap-2.5">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        onClick={() => setActiveTab("action")}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        Go to Dispute Email <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </section>
                  </div>
                </motion.div>
              )}

              {/* TAB 2: FLAGGED FEES */}
              {activeTab === "fees" && (
                <motion.div
                  key="fees"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className={`rounded-2xl border p-6 ${cardClass}`}
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold">Line-by-Line Bill Audit</h3>
                      <p className="text-xs opacity-65">
                        Highlighted items are optional riders or above-market charges you can dispute
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveTab("simulator")}
                      className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:underline"
                    >
                      Simulate Lower Tariff <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {result.bill.lineItems.map((item) => (
                      <div
                        key={item.label}
                        className={`rounded-2xl border p-4 ${
                          item.disputable
                            ? highContrast
                              ? "border-yellow-400 bg-black"
                              : "border-rose-200 bg-rose-50/70"
                            : highContrast
                            ? "border-zinc-700"
                            : "border-slate-100 bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.disputable
                                  ? "bg-rose-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {item.disputable ? "Flagged • Disputable" : item.category}
                            </span>
                            <h4 className="mt-2 font-bold">{item.label}</h4>
                          </div>
                          <span className="text-lg font-black">
                            {sym}
                            {item.amount.toFixed(2)}
                          </span>
                        </div>
                        {item.note && (
                          <p className="mt-2 text-xs leading-relaxed opacity-80">
                            {item.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* TAB 3: INTERACTIVE WHAT-IF SIMULATOR */}
              {activeTab === "simulator" && (
                <motion.div
                  key="simulator"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <WhatIfSimulator
                    currency={sym}
                    currentMonthlyBill={result.bill.totalAmount}
                    optimizedMonthlyBill={Math.max(
                      0,
                      result.bill.totalAmount - result.monthlySavings
                    )}
                    kwhUsed={result.bill.kwhUsed}
                    highContrast={highContrast}
                  />
                </motion.div>
              )}

              {/* TAB 4: DISPUTE EMAIL & SOURCES */}
              {activeTab === "action" && (
                <motion.div
                  key="action"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <section className={`rounded-2xl border p-6 ${cardClass}`}>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-extrabold">
                        <Mail className="h-5 w-5 text-emerald-600" />
                        Ready-to-Send Dispute &amp; Rate Review Email
                      </div>
                      <div className="flex items-center gap-2">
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
                        <a
                          href={mailtoHref}
                          className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          Open in Mail App <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                    <pre
                      className={`whitespace-pre-wrap rounded-xl p-5 font-sans text-sm leading-relaxed ${
                        highContrast
                          ? "bg-black text-white"
                          : "bg-slate-50 text-slate-800"
                      }`}
                    >
                      {result.disputeEmail}
                    </pre>
                  </section>

                  <TransparencyPanel
                    mode={result.mode}
                    modelsUsed={result.modelsUsed}
                    tavilySources={result.tavilySources}
                    highContrast={highContrast}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </main>
  );
}