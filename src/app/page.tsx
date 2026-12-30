"use client";

import { useState, useRef, useEffect, useMemo } from "react";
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
  Moon,
  Sun,
  Type,
  Copy,
  Check,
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
  Printer,
  Eye,
  BadgeCheck,
  RotateCcw,
  Activity,
  Gauge,
  X,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { SAMPLE_BILLS } from "@/lib/sampleBills";
import type { AnalysisResult } from "@/app/api/analyze/route";
import { convertPdfToImage } from "@/lib/pdfToImage";
import WhatIfSimulator from "@/components/WhatIfSimulator";
import TransparencyPanel from "@/components/TransparencyPanel";
import AskAssistant from "@/components/AskAssistant";
import InfoTip from "@/components/InfoTip";
import BillHistoryPanel, { SavedAudit } from "@/components/BillHistoryPanel";
import VisualEvidenceOverlay, { EvidenceBox } from "@/components/VisualEvidenceOverlay";
import PrivacyRedactorModal from "@/components/PrivacyRedactorModal";

type TabId = "overview" | "fees" | "simulator" | "action";

const PIPELINE_STEPS = [
  { label: "Vision Extract", sub: "Nemotron 3.5 Super VL", icon: ScanEye },
  { label: "Math + Meter Check", sub: "Verify & Cross-Check", icon: BadgeCheck },
  { label: "ML Anomaly Model", sub: "Trained Weights & Forecast", icon: Brain },
  { label: "Live Rate Search", sub: "Tavily Web Research", icon: Globe },
  { label: "Accessible Action", sub: "Nemotron 3.5 Lightning", icon: MessageSquareText },
];

const TABS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "fees", label: "Flagged Fees", icon: Receipt },
  { id: "simulator", label: "What-If Simulator", icon: Sliders },
  { id: "action", label: "Dispute & Sources", icon: Send },
];

function createSavedAudit(auditResult: AnalysisResult): SavedAudit {
  return {
    id: `${Date.now()}-${auditResult.bill.id}`,
    savedAt: new Date().toLocaleDateString(),
    result: auditResult,
  };
}

export default function Home() {
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [pdfMetaLabel, setPdfMetaLabel] = useState<string | null>(null);

  // Optional physical electric meter photo for multi-image cross-check
  const [meterFileName, setMeterFileName] = useState<string | null>(null);
  const [meterPreviewUrl, setMeterPreviewUrl] = useState<string | null>(null);
  const [meterBase64, setMeterBase64] = useState<string | null>(null);
  const [meterMime, setMeterMime] = useState<string>("image/jpeg");
  const [redactBeforeUpload, setRedactBeforeUpload] = useState(false);
  const [pendingRedaction, setPendingRedaction] = useState<{
    dataUrl: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [emailLang, setEmailLang] = useState<"en" | "he">("en");

  const [loading, setLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<SavedAudit[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [excludedFees, setExcludedFees] = useState<string[]>([]);
  const [customEmail, setCustomEmail] = useState<string>("");
  const [showChecks, setShowChecks] = useState(false);
  const [showTrace, setShowTrace] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const meterInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedTheme = window.localStorage.getItem("wattwise-theme");
      if (savedTheme === "dark") setDarkMode(true);
      if (savedTheme === "light") setDarkMode(false);

      try {
        const savedHist = window.localStorage.getItem("wattwise-history");
        if (savedHist) setHistory(JSON.parse(savedHist));
      } catch {
        // Ignore corrupt storage
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function saveToHistory(auditResult: AnalysisResult) {
    const entry = createSavedAudit(auditResult);
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 12);
      try {
        window.localStorage.setItem("wattwise-history", JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }

  function clearHistory() {
    setHistory([]);
    window.localStorage.removeItem("wattwise-history");
  }

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev;
      window.localStorage.setItem("wattwise-theme", next ? "dark" : "light");
      return next;
    });
  }

  function startPipelineTicker() {
    let step = 0;
    setActiveStep(0);
    const timer = window.setInterval(() => {
      step = Math.min(step + 1, PIPELINE_STEPS.length - 1);
      setActiveStep(step);
    }, 320);
    return () => window.clearInterval(timer);
  }

  function clearMeterPhoto() {
    setMeterFileName(null);
    setMeterPreviewUrl(null);
    setMeterBase64(null);
  }

  function resetToHome() {
    if (typeof window !== "undefined") window.speechSynthesis.cancel();
    setSpeaking(false);
    setResult(null);
    setUploadedName(null);
    setUploadedPreviewUrl(null);
    setPdfMetaLabel(null);
    setExcludedFees([]);
    setCustomEmail("");
    setEmailLang("en");
    setShowChecks(false);
    setShowTrace(false);
    setErrorMsg(null);
    setActiveTab("overview");
  }

  function hydrateAudit(audit: AnalysisResult) {
    setResult(audit);
    setExcludedFees([]);
    setEmailLang("en");
    setCustomEmail(audit.disputeEmail);
    setShowChecks(false);
    setShowTrace(false);
  }

  function getPreviousBillPayload() {
    if (history.length === 0) return undefined;
    const latest = history[0].result;
    return {
      provider: latest.bill.provider,
      period: latest.bill.period,
      currency: latest.currency,
      ratePerKwh: latest.bill.ratePerKwh,
      totalAmount: latest.bill.totalAmount,
    };
  }

  function handleMeterFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("Please upload a meter photo under 4 MB (PNG, JPG, or WebP).");
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setMeterFileName(file.name);
      setMeterPreviewUrl(dataUrl);
      setMeterBase64(dataUrl.split(",")[1] || null);
      setMeterMime(file.type || "image/jpeg");
    };
    reader.readAsDataURL(file);
  }

  async function runAudit(billId: string) {
    setUploadedName(null);
    setUploadedPreviewUrl(null);
    setPdfMetaLabel(null);
    setLoading(true);
    setResult(null);
    setErrorMsg(null);
    setCopied(false);
    setActiveTab("overview");

    const stopTicker = startPipelineTicker();
    try {
      const previousBill = getPreviousBillPayload();
      const [res] = await Promise.all([
        fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            billId,
            ...(meterBase64 ? { meterBase64, meterMime } : {}),
            ...(previousBill ? { previousBill } : {}),
          }),
        }),
        new Promise((r) => setTimeout(r, 900)),
      ]);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong.");
      } else {
        const audit = data as AnalysisResult;
        hydrateAudit(audit);
        saveToHistory(audit);
      }
    } catch {
      setErrorMsg("Network error—please make sure the server is running.");
    } finally {
      stopTicker();
      setActiveStep(-1);
      setLoading(false);
    }
  }

  async function submitImagePayload(
    dataUrl: string,
    mimeType: string,
    displayFileName: string
  ) {
    const base64 = dataUrl.split(",")[1];
    setUploadedName(displayFileName);
    setUploadedPreviewUrl(dataUrl);
    setLoading(true);
    setResult(null);
    setErrorMsg(null);
    setCopied(false);
    setActiveTab("overview");

    const stopTicker = startPipelineTicker();
    try {
      const previousBill = getPreviousBillPayload();
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          imageMime: mimeType,
          fileName: displayFileName,
          ...(meterBase64 ? { meterBase64, meterMime } : {}),
          ...(previousBill ? { previousBill } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not analyze this bill.");
      } else {
        const audit = data as AnalysisResult;
        hydrateAudit(audit);
        saveToHistory(audit);
      }
    } catch {
      setErrorMsg("Network error while uploading the bill.");
    } finally {
      stopTicker();
      setActiveStep(-1);
      setLoading(false);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setErrorMsg(null);

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (isPdf) {
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg("Please upload a PDF bill under 10 MB.");
        return;
      }
      setLoading(true);
      setUploadedName(`${file.name} (rendering PDF...)`);
      setActiveStep(0);
      try {
        const converted = await convertPdfToImage(file, 2);
        setPdfMetaLabel(
          `PDF converted (${converted.renderedPages}/${converted.totalPages} ${
            converted.totalPages === 1 ? "page" : "pages"
          })`
        );
        if (redactBeforeUpload) {
          setLoading(false);
          setActiveStep(-1);
          setPendingRedaction({
            dataUrl: converted.dataUrl,
            mimeType: "image/jpeg",
            fileName: file.name,
          });
          return;
        }
        await submitImagePayload(converted.dataUrl, "image/jpeg", file.name);
      } catch {
        setLoading(false);
        setActiveStep(-1);
        setErrorMsg(
          "Could not read this PDF. Try a non-password-protected PDF or a PNG/JPG screenshot."
        );
      }
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("Please upload a PNG, JPG, or WebP image under 4 MB.");
      return;
    }

    setPdfMetaLabel(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      const mimeType = file.type || "image/png";
      if (redactBeforeUpload) {
        setPendingRedaction({ dataUrl, mimeType, fileName: file.name });
        return;
      }
      await submitImagePayload(dataUrl, mimeType, file.name);
    };
    reader.readAsDataURL(file);
  }

  function buildEmailWithFees(
    audit: AnalysisResult,
    nextExcluded: string[],
    lang: "en" | "he"
  ): string {
    const sym = audit.currency || "$";
    const activeItems = audit.bill.lineItems.filter(
      (i) => i.disputable && !nextExcluded.includes(i.label)
    );
    const totalDisputed = activeItems.reduce((s, i) => s + i.amount, 0);
    const listBlock =
      activeItems.length > 0
        ? activeItems
            .map((i) => `- ${i.label}: ${sym}${i.amount.toFixed(2)}`)
            .join("\n")
        : "- (Rate comparison review only)";

    const meter = audit.meterCrossCheck;
    const isOverbilled = meter?.status === "overbilled";

    if (lang === "he") {
      const serialLine = meter?.meterSerialOnBill
        ? ` (מס׳ מונה: ${meter.meterSerialOnBill})`
        : "";
      if (isOverbilled && meter) {
        return `נושא: בקשה דחופה לתיקון קריאת מונה וחשבון חשמל${serialLine}\n\nשלום לצוות שירות הלקוחות של ${audit.bill.provider},\n\nאבקש לבצע תיקון לחשבון החשמל שלי לתקופת ${audit.bill.period} על סך ${sym}${audit.bill.totalAmount.toFixed(2)}.\n\nבחשבון מופיעה קריאה מוערכת (הערכה) של ${meter.billedReadingKwh.toLocaleString()} קוט"ש, בעוד שצילום המונה הפיזי (${meter.meterType}) מראה קריאה בפועל של ${meter.actualMeterReadingKwh.toLocaleString()} קוט"ש — פער של ${meter.discrepancyKwh} קוט"ש (כ-${sym}${meter.estimatedOverchargeAmount.toFixed(2)} חיוב יתר).\n\nבנוסף, אבקש לבדוק ולהסיר חיובים אופציונליים בסך ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\nאודה להפקת חשבון מתוקן בהתאם לקריאת המונה בפועל ולאישור בכתב.\n\nבברכה,\n[שמך המלא]`;
      }
      return `נושא: בקשה לבדיקת חיובים והצעת תעריף חשמל מוזל${serialLine}\n\nשלום לצוות שירות הלקוחות של ${audit.bill.provider},\n\nלאחר בדיקת חשבון החשמל שלי לתקופת ${audit.bill.period} על סך ${sym}${audit.bill.totalAmount.toFixed(2)} עבור ${audit.bill.kwhUsed} קוט"ש, אבקש לבדוק את התעריף (${sym}${audit.bill.ratePerKwh.toFixed(2)}/קוט"ש) ואת החיובים האופציונליים בסך ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\nאשמח לקבל בכתב הצעה לתעריף קבוע ללא עמלות יציאה.\n\nבברכה,\n[שמך המלא]`;
    }

    if (isOverbilled && meter) {
      return `Subject: Formal Meter Reading Correction & Billing Adjustment Request${meter.meterSerialOnBill ? ` (Meter #${meter.meterSerialOnBill})` : ""}\n\nHello ${audit.bill.provider} Billing Team,\n\nI am writing to request an immediate correction to my ${audit.bill.period} electricity statement totaling ${sym}${audit.bill.totalAmount.toFixed(2)}.\n\nMy statement reflects a billed reading of ${meter.billedReadingKwh.toLocaleString()} kWh, whereas my physical ${meter.meterType} currently reads ${meter.actualMeterReadingKwh.toLocaleString()} kWh—an overstatement of ${meter.discrepancyKwh} kWh (approximately ${sym}${meter.estimatedOverchargeAmount.toFixed(2)} at ${sym}${audit.bill.ratePerKwh.toFixed(3)}/kWh). I have a timestamped photo of my physical meter available to attach.\n\nAdditionally, please review these flagged line items totaling ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\nPlease issue a corrected invoice based on my actual meter reading and confirm the adjustment in writing.\n\nThank you,\n[Your Name]`;
    }

    return `Subject: Account Billing Review & Request to Remove Optional Fees\n\nHello ${audit.bill.provider} Billing Team,\n\nI recently reviewed my ${audit.bill.period} electricity statement totaling ${sym}${audit.bill.totalAmount.toFixed(2)} for ${audit.bill.kwhUsed} kWh. I noticed my rate (${sym}${audit.bill.ratePerKwh.toFixed(2)}/kWh) is above comparable fixed offers, along with ${sym}${totalDisputed.toFixed(2)} in flagged charges:\n${listBlock}\n\nPlease confirm which optional fees can be removed and share your lowest available fixed-rate tariff.\n\nThank you,\n[Your Name]`;
  }

  function toggleFee(label: string) {
    if (!result) return;
    setExcludedFees((prev) => {
      const next = prev.includes(label)
        ? prev.filter((item) => item !== label)
        : [...prev, label];
      setCustomEmail(buildEmailWithFees(result, next, emailLang));
      return next;
    });
  }

  const liveMetrics = useMemo(() => {
    if (!result) return { disputableTotal: 0, annualSavings: 0, monthlySavings: 0 };
    const excludedSum = result.bill.lineItems
      .filter((i) => i.disputable && excludedFees.includes(i.label))
      .reduce((s, i) => s + i.amount, 0);

    const disputableTotal = Math.max(0, result.disputableTotal - excludedSum);
    const monthlySavings = Math.max(0, result.monthlySavings - excludedSum);
    const annualSavings = Math.round(monthlySavings * 12);
    return { disputableTotal, monthlySavings, annualSavings };
  }, [result, excludedFees]);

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
    if (!customEmail) return;
    await navigator.clipboard.writeText(customEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200/90 bg-white text-zinc-900 shadow-sm";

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
      )}&body=${encodeURIComponent(customEmail)}`
    : "#";

  const verification = result?.verification;
  const trace = result?.pipelineTrace ?? [];
  const meterCheck = result?.meterCrossCheck;

  return (
    <main
      style={{
        backgroundImage: darkMode
          ? "radial-gradient(rgba(20, 184, 166, 0.08) 1px, transparent 1px)"
          : "radial-gradient(rgba(6, 78, 59, 0.09) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? "bg-[#0a0e12] text-zinc-100" : "bg-[#f1f3ef] text-zinc-900"
      } ${largeText ? "text-lg" : "text-base"}`}
    >
      {/* Top Navigation */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md print:hidden ${
          darkMode
            ? "border-zinc-800/90 bg-[#0a0e12]/90"
            : "border-zinc-200/80 bg-white/90"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3.5">
          <button
            type="button"
            onClick={resetToHome}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#064e3b] text-emerald-300 shadow-sm">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold leading-none tracking-tight">
                WattWise
              </span>
              <span
                className={`mt-0.5 block text-[11px] font-medium ${
                  darkMode ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                Electricity Bill Auditor
              </span>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {result && !loading && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    darkMode
                      ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-teal-500"
                      : "border-zinc-300 bg-white text-zinc-700 hover:border-teal-600"
                  }`}
                >
                  <Printer className="h-3.5 w-3.5 text-teal-600" />
                  Print / PDF
                </button>
                <button
                  type="button"
                  onClick={resetToHome}
                  className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    darkMode
                      ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500"
                      : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-600"
                  }`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  New Audit
                </button>
              </>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                darkMode
                  ? "border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-emerald-500"
                  : "border-zinc-300 bg-white text-zinc-800 hover:border-emerald-600"
              }`}
            >
              {darkMode ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-emerald-400" />
                  Dark
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  Light
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                largeText
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : darkMode
                  ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-emerald-600"
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              Large Text
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10 pb-24">
        {errorMsg && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* LANDING VIEW */}
        {!result && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <section className="mb-8 overflow-hidden rounded-3xl border border-emerald-900/40 bg-[#053b2c] px-7 py-10 text-white sm:px-10">
              <div className="max-w-3xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/60 px-3.5 py-1 text-xs font-semibold text-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Free • PDF + Meter Photo Cross-Check • English &amp; Hebrew
                </div>
                <h2 className="text-3xl font-black tracking-tight sm:text-5xl">
                  Stop overpaying on your{" "}
                  <span className="text-emerald-300">electricity bill.</span>
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                  Drop a PDF or screenshot of your utility bill—optionally pair it
                  with a photo of your physical electric meter to catch
                  estimated-reading overcharges—and get a verified audit plus a
                  ready-to-send dispute email.
                </p>
              </div>
            </section>

            {/* Two-Column Intake */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-3 lg:col-span-5">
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
                  className={`group flex flex-1 min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition ${
                    dragActive
                      ? "border-teal-500 bg-teal-500/10"
                      : darkMode
                      ? "border-zinc-700 bg-[#11181c] hover:border-emerald-500"
                      : "border-zinc-300 bg-white hover:border-[#053b2c] hover:bg-emerald-50/30"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm transition group-hover:scale-105">
                    <Upload className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">Upload Your Bill</h3>
                  <p
                    className={`mt-1.5 max-w-xs text-sm ${
                      darkMode ? "text-zinc-400" : "text-zinc-500"
                    }`}
                  >
                    PDF (up to 2 pages), PNG, JPG, or WebP. Reads English &amp;
                    Hebrew bills with automatic ₪ / $ / € / £ detection.
                  </p>
                  <span className="mt-4 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition group-hover:bg-emerald-700">
                    Choose PDF or Image
                  </span>
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className={`mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      redactBeforeUpload
                        ? "border-emerald-600 bg-emerald-600/10 text-emerald-600"
                        : darkMode
                        ? "border-zinc-700 bg-zinc-900 text-zinc-300"
                        : "border-zinc-200 bg-stone-50 text-zinc-600"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={redactBeforeUpload}
                      onChange={(e) => setRedactBeforeUpload(e.target.checked)}
                      className="h-3.5 w-3.5 accent-emerald-600"
                    />
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Blur Private Info
                  </label>
                </div>

                {/* Optional Multi-Image Physical Meter Photo */}
                <div className={`rounded-2xl border p-4 ${cardClass}`}>
                  <input
                    ref={meterInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleMeterFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
                        <Gauge className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          Optional: Physical Meter Photo
                          <InfoTip
                            darkMode={darkMode}
                            text="Nemotron 3.5 Super VL compares your bill against your actual meter reading to catch estimated-reading overcharges in any market."
                          />
                        </div>
                        <p className="text-[11px] opacity-65">
                          {meterFileName
                            ? `Attached: ${meterFileName}`
                            : "Catch estimated-reading overbills"}
                        </p>
                      </div>
                    </div>
                    {meterFileName ? (
                      <button
                        type="button"
                        onClick={clearMeterPhoto}
                        aria-label="Remove meter photo"
                        className="rounded-full p-1.5 text-rose-500 transition hover:bg-rose-500/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => meterInputRef.current?.click()}
                        className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          darkMode
                            ? "border-zinc-700 hover:border-amber-500"
                            : "border-zinc-300 hover:border-amber-600"
                        }`}
                      >
                        Add Photo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider opacity-65">
                    Or Try a 1-Click Sample Bill
                  </span>
                  <span className="text-xs font-semibold text-teal-600">
                    {meterBase64 ? "With Meter Cross-Check" : "Instant demo"}
                  </span>
                </div>

                {SAMPLE_BILLS.map((bill, idx) => (
                  <motion.button
                    key={bill.id}
                    type="button"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    whileHover={{ x: 4 }}
                    onClick={() => runAudit(bill.id)}
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-5 text-left transition ${cardClass} hover:border-emerald-600`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          idx === 0
                            ? "bg-amber-500/15 text-amber-600"
                            : idx === 1
                            ? "bg-teal-600/15 text-teal-600"
                            : "bg-emerald-600/15 text-emerald-600"
                        }`}
                      >
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="font-bold">{bill.title}</h4>
                        <p className={`mt-0.5 text-sm ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                          {bill.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                          darkMode ? "bg-zinc-800 text-zinc-100" : "bg-stone-100 text-zinc-900"
                        }`}
                      >
                        {bill.currency || "$"}
                        {bill.totalAmount.toFixed(2)}
                      </span>
                      <ArrowRight className="h-4 w-4 text-emerald-600" />
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>

            {/* Saved History & Rate-Creep Tracker */}
            <BillHistoryPanel
              history={history}
              darkMode={darkMode}
              onSelect={(audit) => {
                setUploadedPreviewUrl(null);
                setPdfMetaLabel(null);
                hydrateAudit(audit.result);
                setActiveTab("overview");
              }}
              onClear={clearHistory}
            />

            {/* Clean 3-Step Strip */}
            <section className="mt-10 grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: ScanEye,
                  accent: "text-teal-600",
                  title: "1. Multi-Image Vision Check",
                  desc: "Nemotron 3.5 Super VL extracts tariffs from PDFs/photos and cross-checks your physical electric meter.",
                },
                {
                  icon: Brain,
                  accent: "text-amber-600",
                  title: "2. ML Anomaly & Forecast",
                  desc: "Trained baseline statistics & seasonal curves score overcharge risk and project 12-month savings.",
                },
                {
                  icon: Mail,
                  accent: "text-emerald-600",
                  title: "3. Actionable Dispute",
                  desc: "Tavily verifies live rates in parallel while Nemotron Lightning drafts a meter-correction or fee dispute.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className={`rounded-2xl border p-5 ${cardClass}`}>
                    <Icon className={`h-5 w-5 ${item.accent}`} />
                    <h4 className="mt-3 text-sm font-bold">{item.title}</h4>
                    <p className={`mt-1 text-xs leading-relaxed ${darkMode ? "text-zinc-400" : "text-zinc-600"}`}>
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </section>
          </motion.div>
        )}

        {/* PIPELINE LOADER */}
        <AnimatePresence>
          {loading && (
            <motion.section
              key="loader"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className={`mx-auto my-12 max-w-4xl rounded-2xl border p-8 ${cardClass}`}
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3 text-base font-bold">
                  <span className="relative flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                  </span>
                  Auditing {uploadedName || "your electricity bill"}...
                </div>
                <span className="font-mono text-xs font-bold text-teal-600">
                  {Math.min(activeStep + 1, 5)} / 5
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-5">
                {PIPELINE_STEPS.map((step, i) => {
                  const Icon = step.icon;
                  const active = i <= activeStep;
                  return (
                    <motion.div
                      key={step.label}
                      animate={{ scale: i === activeStep ? 1.03 : 1 }}
                      className={`rounded-xl border p-4 transition ${
                        active
                          ? "border-emerald-700 bg-[#053b2c] text-white"
                          : darkMode
                          ? "border-zinc-800 bg-zinc-950 text-zinc-500"
                          : "border-zinc-200 bg-stone-50 text-zinc-400"
                      }`}
                    >
                      <Icon className="mb-2 h-5 w-5" />
                      <div className="text-xs font-bold">{step.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-85">{step.sub}</div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* AUDIT WORKSPACE */}
        {result && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Layered Summary Header */}
            <section className={`rounded-2xl border p-6 ${cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-500/20 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{result.bill.provider}</h2>
                    <span className="rounded-full bg-[#053b2c] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                      {result.mode === "live" ? "LIVE Nebius API" : "Smart Demo"}
                    </span>
                    <span className="rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-teal-600">
                      {result.detectedLanguage}
                    </span>
                    {verification && (
                      <button
                        type="button"
                        onClick={() => setShowChecks((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                          verification.status === "warning"
                            ? "bg-amber-500/20 text-amber-600 hover:bg-amber-500/30"
                            : "bg-emerald-600/15 text-emerald-600 hover:bg-emerald-600/25"
                        }`}
                      >
                        <BadgeCheck className="h-3.5 w-3.5" />
                        {verification.status === "repaired"
                          ? `Auto-Repaired • ${verification.confidenceScore}%`
                          : verification.status === "verified"
                          ? `Math Verified • ${verification.confidenceScore}%`
                          : `Needs Review • ${verification.confidenceScore}%`}
                      </button>
                    )}
                    {meterCheck?.performed && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          meterCheck.status === "overbilled"
                            ? "bg-rose-500/15 text-rose-500"
                            : meterCheck.status === "unreadable"
                            ? "bg-amber-500/20 text-amber-600"
                            : "bg-emerald-600/15 text-emerald-600"
                        }`}
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        {meterCheck.status === "overbilled"
                          ? `Meter Overbill: ${meterCheck.discrepancyKwh} kWh`
                          : meterCheck.status === "unreadable"
                          ? "Meter Unreadable"
                          : "Meter Verified"}
                      </span>
                    )}
                    {trace.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowTrace((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold transition ${
                          darkMode
                            ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                            : "bg-stone-100 text-zinc-700 hover:bg-stone-200"
                        }`}
                      >
                        <Activity className="h-3.5 w-3.5 text-teal-600" />
                        Trace • {result.totalDurationMs ?? 0}ms
                      </button>
                    )}
                  </div>
                  <p className={`mt-1 text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                    {result.bill.period} • {result.bill.kwhUsed} kWh • Current Bill:{" "}
                    {sym}
                    {result.bill.totalAmount.toFixed(2)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={toggleReadAloud}
                  className="flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 print:hidden"
                >
                  {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking ? "Stop Audio" : "Read Summary Aloud"}
                </button>
              </div>

              {/* Expandable Self-Verification Checks */}
              {verification && showChecks && (
                <div
                  className={`mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-3 ${
                    darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
                  }`}
                >
                  {verification.checks.map((chk) => (
                    <div key={chk.name} className="text-xs">
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>{chk.name}</span>
                        <span className={chk.passed ? "text-emerald-600" : "text-amber-600"}>
                          {chk.passed ? "PASS" : "CHECK"}
                        </span>
                      </div>
                      <p className="mt-1 opacity-70">{chk.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Expandable Live Agent Pipeline Trace */}
              {trace.length > 0 && showTrace && (
                <div
                  className={`mt-4 space-y-2 rounded-xl border p-4 ${
                    darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider opacity-70">
                    <span>Agent Execution Trace</span>
                    <div className="flex flex-wrap items-center gap-3 font-mono">
                      {result.tokenUsage && (
                        <span className="text-teal-600">
                          {(
                            result.tokenUsage.promptTokens +
                            result.tokenUsage.completionTokens
                          ).toLocaleString()}{" "}
                          tok • ${result.tokenUsage.estimatedCostUsd.toFixed(5)}
                        </span>
                      )}
                      <span>Total: {result.totalDurationMs}ms</span>
                    </div>
                  </div>
                  {result.repairDiff && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        result.repairDiff.improved
                          ? "border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      <span className="font-bold">
                        {result.repairDiff.improved
                          ? "Auto-Repair Verified Improvement:"
                          : "Auto-Repair Checked (Kept Pass 1):"}
                      </span>{" "}
                      Line-item sum {sym}
                      {result.repairDiff.beforeSum.toFixed(2)} → {sym}
                      {result.repairDiff.afterSum.toFixed(2)} (delta {sym}
                      {Math.abs(result.repairDiff.beforeDelta).toFixed(2)} → {sym}
                      {Math.abs(result.repairDiff.afterDelta).toFixed(2)})
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {trace.map((step) => (
                      <div
                        key={step.id}
                        className={`rounded-lg border p-3 text-xs ${
                          darkMode ? "border-zinc-800 bg-[#11181c]" : "border-zinc-200 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{step.label}</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                step.status === "completed"
                                  ? "bg-emerald-600/15 text-emerald-600"
                                  : step.status === "repaired"
                                  ? "bg-teal-600/15 text-teal-600"
                                  : "bg-amber-500/15 text-amber-600"
                              }`}
                            >
                              {step.status}
                            </span>
                            <span className="font-mono text-[10px] opacity-65">
                              {step.durationMs}ms
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 opacity-75">{step.detail}</p>
                        {step.model && (
                          <p className="mt-1 font-mono text-[10px] text-teal-600">
                            {step.model}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.driftAlert && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span>{result.driftAlert.message}</span>
                </div>
              )}

              {result.note && (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  {result.note}
                </div>
              )}

              {/* 3 KPI Cards */}
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-800 bg-[#053b2c] p-4 text-white">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                    <TrendingDown className="h-4 w-4" /> Est. Annual Savings
                    <InfoTip
                      darkMode={true}
                      text="Updates live if you uncheck fees in the Flagged Fees tab."
                    />
                  </div>
                  <div className="mt-1.5 font-mono text-3xl font-black tabular-nums">
                    {sym}
                    {liveMetrics.annualSavings.toFixed(0)}
                    <span className="font-sans text-sm font-semibold text-emerald-200/80">
                      /yr
                    </span>
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"}`}>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                    <ShieldAlert className="h-4 w-4" /> ML Anomaly Score
                    <InfoTip
                      darkMode={darkMode}
                      text="Scored from trained dataset rate deviation, usage z-score, and disputable fee ratio."
                    />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className={`font-mono text-3xl font-black tabular-nums ${riskColor}`}>
                      {result.anomalyScore}
                    </span>
                    <span className="text-xs font-medium opacity-65">
                      / 100 ({result.anomalyLabel} Risk)
                    </span>
                  </div>
                  {result.mlDiagnostics && (
                    <div className="mt-1 font-mono text-[11px] opacity-65">
                      Rate {result.mlDiagnostics.rateDeviationPct >= 0 ? "+" : ""}
                      {result.mlDiagnostics.rateDeviationPct}% vs baseline • z=
                      {result.mlDiagnostics.usageZScore}
                    </div>
                  )}
                </div>

                <div className={`rounded-xl border p-4 ${darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"}`}>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-500">
                    <Receipt className="h-4 w-4" /> Selected Disputable Fees
                    <InfoTip
                      darkMode={darkMode}
                      text="Optional riders or add-ons currently selected to include in your dispute email."
                    />
                  </div>
                  <div className="mt-1.5 font-mono text-3xl font-black tabular-nums">
                    {sym}
                    {liveMetrics.disputableTotal.toFixed(2)}
                  </div>
                </div>
              </div>
            </section>

            {/* Tab Bar */}
            <nav
              className={`flex flex-wrap gap-1.5 rounded-2xl border p-1.5 print:hidden ${cardClass}`}
              aria-label="Audit sections"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const badgeCount =
                  tab.id === "fees"
                    ? result.bill.lineItems.filter(
                        (i) => i.disputable && !excludedFees.includes(i.label)
                      ).length
                    : null;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                      isActive
                        ? "text-white"
                        : darkMode
                        ? "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        : "text-zinc-600 hover:bg-stone-100"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeTabPill"
                        className="absolute inset-0 rounded-xl bg-[#053b2c]"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.35 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {tab.label}
                      {badgeCount !== null && badgeCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            isActive
                              ? "bg-emerald-400/25 text-emerald-100"
                              : "bg-rose-500/15 text-rose-500"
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

            {/* Tab Views */}
            <AnimatePresence mode="wait">
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {/* Physical Meter Cross-Check Card */}
                  {meterCheck?.performed && (
                    <section
                      className={`rounded-2xl border p-6 ${
                        meterCheck.status === "overbilled"
                          ? darkMode
                            ? "border-rose-500/50 bg-rose-950/20"
                            : "border-rose-200 bg-rose-50/60"
                          : meterCheck.status === "unreadable"
                          ? darkMode
                            ? "border-amber-500/50 bg-amber-950/20"
                            : "border-amber-200 bg-amber-50/60"
                          : cardClass
                      }`}
                    >
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Gauge className="h-5 w-5 text-amber-600" />
                          <h3 className="text-base font-bold">
                            Physical Meter vs. Utility Bill Cross-Check
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              meterCheck.readingBasis === "estimated"
                                ? "bg-amber-500/20 text-amber-600"
                                : meterCheck.readingBasis === "actual"
                                ? "bg-emerald-600/15 text-emerald-600"
                                : "bg-zinc-500/15 text-zinc-500"
                            }`}
                          >
                            {meterCheck.readingBasis === "estimated"
                              ? "Estimated (הערכה)"
                              : meterCheck.readingBasis === "actual"
                              ? "Actual (קריאה)"
                              : "Basis Unknown"}
                          </span>
                          {meterCheck.meterSerialOnBill && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                                meterCheck.serialMatch === false
                                  ? "bg-rose-500/15 text-rose-500"
                                  : meterCheck.serialMatch === true
                                  ? "bg-emerald-600/15 text-emerald-600"
                                  : "bg-zinc-500/15 text-zinc-500"
                              }`}
                            >
                              {meterCheck.serialMatch === true
                                ? `Serial Match: ${meterCheck.meterSerialOnBill}`
                                : meterCheck.serialMatch === false
                                ? `Serial Mismatch: ${meterCheck.meterSerialOnBill}`
                                : `Serial: ${meterCheck.meterSerialOnBill}`}
                            </span>
                          )}
                          <span className="rounded-full bg-[#053b2c] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                            {meterCheck.meterType}
                          </span>
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-12">
                        {meterPreviewUrl && (
                          <div className="md:col-span-4">
                            <VisualEvidenceOverlay
                              imageUrl={meterPreviewUrl}
                              alt="Uploaded physical electric meter"
                              maxHeightClass="max-h-44"
                              darkMode={darkMode}
                              boxes={
                                meterCheck.meterDisplayBbox
                                  ? [
                                      {
                                        label: "Meter Display",
                                        amount:
                                          meterCheck.actualMeterReadingKwh > 0
                                            ? `${meterCheck.actualMeterReadingKwh.toLocaleString()} kWh`
                                            : "Unreadable",
                                        bbox: meterCheck.meterDisplayBbox,
                                        variant:
                                          meterCheck.status === "overbilled"
                                            ? "danger"
                                            : meterCheck.status === "unreadable"
                                            ? "warning"
                                            : "ok",
                                      },
                                    ]
                                  : []
                              }
                            />
                          </div>
                        )}
                        <div
                          className={`space-y-3 ${
                            meterPreviewUrl ? "md:col-span-8" : "md:col-span-12"
                          }`}
                        >
                          <div className="grid grid-cols-3 gap-3">
                            <div
                              className={`rounded-xl border p-3 ${
                                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
                              }`}
                            >
                              <div className="text-[10px] font-bold uppercase opacity-60">
                                Billed Reading
                              </div>
                              <div className="mt-1 font-mono text-base font-black">
                                {meterCheck.billedReadingKwh.toLocaleString()} kWh
                              </div>
                            </div>
                            <div
                              className={`rounded-xl border p-3 ${
                                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
                              }`}
                            >
                              <div className="text-[10px] font-bold uppercase opacity-60">
                                Physical Meter
                              </div>
                              <div
                                className={`mt-1 font-mono text-base font-black ${
                                  meterCheck.status === "unreadable"
                                    ? "text-amber-600"
                                    : "text-emerald-600"
                                }`}
                              >
                                {meterCheck.status === "unreadable"
                                  ? "Unreadable"
                                  : `${meterCheck.actualMeterReadingKwh.toLocaleString()} kWh`}
                              </div>
                            </div>
                            <div
                              className={`rounded-xl border p-3 ${
                                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-white"
                              }`}
                            >
                              <div className="text-[10px] font-bold uppercase opacity-60">
                                Discrepancy
                              </div>
                              <div
                                className={`mt-1 font-mono text-base font-black ${
                                  meterCheck.status === "overbilled"
                                    ? "text-rose-500"
                                    : meterCheck.status === "unreadable"
                                    ? "text-amber-600"
                                    : "text-emerald-600"
                                }`}
                              >
                                {meterCheck.status === "unreadable"
                                  ? "—"
                                  : `${meterCheck.discrepancyKwh > 0 ? "+" : ""}${meterCheck.discrepancyKwh} kWh`}
                                {meterCheck.estimatedOverchargeAmount > 0 && (
                                  <span className="block font-sans text-xs font-semibold">
                                    (~{sym}
                                    {meterCheck.estimatedOverchargeAmount.toFixed(2)})
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed opacity-85">
                            {meterCheck.explanation}
                          </p>
                        </div>
                      </div>
                    </section>
                  )}

                  {uploadedPreviewUrl && (
                    <section className={`rounded-2xl border p-6 ${cardClass}`}>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Eye className="h-5 w-5 text-teal-600" />
                          <h3 className="text-base font-bold">
                            Side-by-Side Vision Extraction (Nemotron 3.5 Super VL)
                          </h3>
                        </div>
                        {pdfMetaLabel && (
                          <span className="rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-bold text-teal-600">
                            {pdfMetaLabel}
                          </span>
                        )}
                      </div>
                      <div className="grid gap-5 md:grid-cols-2">
                        <VisualEvidenceOverlay
                          imageUrl={uploadedPreviewUrl}
                          alt="Uploaded electricity bill preview"
                          maxHeightClass="max-h-72"
                          darkMode={darkMode}
                          boxes={result.bill.lineItems
                            .filter((item): item is typeof item & { bbox: [number, number, number, number] } =>
                              Boolean(item.bbox)
                            )
                            .map((item): EvidenceBox => ({
                              label: item.label,
                              amount: `${sym}${item.amount.toFixed(2)}`,
                              bbox: item.bbox,
                              variant: item.disputable ? "danger" : "ok",
                            }))}
                        />
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          {[
                            ["Provider", result.bill.provider],
                            ["Language", result.detectedLanguage],
                            ["Usage", `${result.bill.kwhUsed} kWh`],
                            ["Unit Rate", `${sym}${result.bill.ratePerKwh.toFixed(3)}/kWh`],
                            ["Total Bill", `${sym}${result.bill.totalAmount.toFixed(2)}`],
                            ["Recommended", result.bill.recommendedPlanName],
                          ].map(([k, v]) => (
                            <div
                              key={k}
                              className={`rounded-xl border p-3 ${
                                darkMode ? "border-zinc-800 bg-zinc-950/70" : "border-zinc-200 bg-stone-50"
                              }`}
                            >
                              <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                                {k}
                              </div>
                              <div className="mt-1 font-bold">{v}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>
                  )}

                  <section
                    className={`rounded-2xl border p-6 ${
                      darkMode
                        ? "border-teal-900/70 bg-teal-950/25"
                        : "border-teal-200 bg-teal-50/50"
                    }`}
                  >
                    <h3 className="flex items-center gap-1.5 text-base font-bold">
                      Plain-English Summary
                      <InfoTip
                        darkMode={darkMode}
                        text="Translates confusing utility jargon into 3 clear sentences anyone can understand."
                      />
                    </h3>
                    <p className="mt-2 leading-relaxed">{result.plainEnglishSummary}</p>
                  </section>

                  <div className="grid gap-6 lg:grid-cols-12">
                    <section className={`rounded-2xl border p-6 lg:col-span-8 ${cardClass}`}>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold">12-Month ML Spend Forecast</h3>
                          <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                            Hover any month to compare current vs. optimized cost
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                            Current
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                            Optimized
                          </span>
                        </div>
                      </div>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={result.forecast}>
                            <defs>
                              <linearGradient id="cCur" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#d97706" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                              </linearGradient>
                              <linearGradient id="cOpt" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0f766e" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#27272a" : "#e4e4e7"} />
                            <XAxis dataKey="month" stroke={darkMode ? "#a1a1aa" : "#71717a"} fontSize={12} />
                            <YAxis stroke={darkMode ? "#a1a1aa" : "#71717a"} fontSize={12} tickFormatter={(v) => `${sym}${v}`} />
                            <Tooltip
                              formatter={(v) => [`${sym}${v}`, ""]}
                              contentStyle={{
                                borderRadius: "10px",
                                border: darkMode ? "1px solid #27272a" : "1px solid #e4e4e7",
                                backgroundColor: darkMode ? "#09090b" : "#ffffff",
                                color: darkMode ? "#f4f4f5" : "#18181b",
                              }}
                            />
                            <Area type="monotone" dataKey="current" name="Current Plan" stroke="#d97706" strokeWidth={2.5} fill="url(#cCur)" />
                            <Area type="monotone" dataKey="optimized" name="Optimized Plan" stroke="#0f766e" strokeWidth={2.5} fill="url(#cOpt)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </section>

                    <section className={`flex flex-col justify-between rounded-2xl border p-6 lg:col-span-4 ${cardClass}`}>
                      <div>
                        <h3 className="text-base font-bold">Next Steps</h3>
                        <ul className="mt-4 space-y-3 text-sm">
                          {result.actionChecklist.map((step) => (
                            <li key={step} className="flex items-start gap-2.5">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("action")}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 print:hidden"
                      >
                        Go to Dispute Email <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </section>
                  </div>
                </motion.div>
              )}

              {activeTab === "fees" && (
                <motion.div
                  key="fees"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className={`rounded-2xl border p-6 ${cardClass}`}
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">Line-by-Line Bill Audit</h3>
                      <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                        Click any flagged fee to include or exclude it from your dispute email &amp; savings
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("simulator")}
                      className="flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline"
                    >
                      Open What-If Simulator <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {result.bill.lineItems.map((item) => {
                      const isExcluded = excludedFees.includes(item.label);
                      return (
                        <div
                          key={item.label}
                          onClick={() => item.disputable && toggleFee(item.label)}
                          className={`rounded-xl border p-4 transition ${
                            item.disputable ? "cursor-pointer" : ""
                          } ${
                            item.disputable && !isExcluded
                              ? darkMode
                                ? "border-rose-500/50 bg-rose-950/25"
                                : "border-rose-200 bg-rose-50/70"
                              : darkMode
                              ? "border-zinc-800 bg-zinc-950/70 opacity-80"
                              : "border-zinc-200 bg-stone-50 opacity-85"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                              {item.disputable && (
                                <input
                                  type="checkbox"
                                  checked={!isExcluded}
                                  onChange={() => toggleFee(item.label)}
                                  onClick={(e) => e.stopPropagation()}
                                  aria-label={`Include ${item.label} in dispute`}
                                  className="mt-1 h-4 w-4 cursor-pointer accent-emerald-600"
                                />
                              )}
                              <div>
                                <span
                                  className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    item.disputable && !isExcluded
                                      ? "bg-rose-600 text-white"
                                      : darkMode
                                      ? "bg-zinc-800 text-zinc-300"
                                      : "bg-zinc-200 text-zinc-700"
                                  }`}
                                >
                                  {item.disputable
                                    ? isExcluded
                                      ? "Excluded by you"
                                      : "Flagged • Disputable"
                                    : item.category}
                                </span>
                                <h4 className="mt-2 font-bold">{item.label}</h4>
                              </div>
                            </div>
                            <span className="font-mono text-lg font-black tabular-nums">
                              {sym}
                              {item.amount.toFixed(2)}
                            </span>
                          </div>
                          {item.note && (
                            <p className="mt-2 text-xs leading-relaxed opacity-75">
                              {item.note}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {activeTab === "simulator" && (
                <motion.div
                  key="simulator"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <WhatIfSimulator
                    currency={sym}
                    currentMonthlyBill={result.bill.totalAmount}
                    optimizedMonthlyBill={Math.max(
                      0,
                      result.bill.totalAmount - liveMetrics.monthlySavings
                    )}
                    kwhUsed={result.bill.kwhUsed}
                    darkMode={darkMode}
                  />
                </motion.div>
              )}

              {activeTab === "action" && (
                <motion.div
                  key="action"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <section className={`rounded-2xl border p-6 ${cardClass}`}>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 font-bold">
                        <Mail className="h-5 w-5 text-teal-600" />
                        Editable Dispute &amp; Meter Correction Email
                      </div>
                      <div className="flex flex-wrap items-center gap-2 print:hidden">
                        {result.hebrewDisputeEmail && (
                          <div
                            className={`inline-flex rounded-full border p-0.5 text-xs font-bold ${
                              darkMode
                                ? "border-zinc-700 bg-zinc-900"
                                : "border-zinc-300 bg-stone-100"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEmailLang("en");
                                setCustomEmail(
                                  excludedFees.length > 0
                                    ? buildEmailWithFees(result, excludedFees, "en")
                                    : result.disputeEmail
                                );
                              }}
                              className={`rounded-full px-3 py-1 transition ${
                                emailLang === "en"
                                  ? "bg-[#053b2c] text-white"
                                  : "opacity-70 hover:opacity-100"
                              }`}
                            >
                              English
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEmailLang("he");
                                setCustomEmail(
                                  excludedFees.length > 0
                                    ? buildEmailWithFees(result, excludedFees, "he")
                                    : result.hebrewDisputeEmail || result.disputeEmail
                                );
                              }}
                              className={`rounded-full px-3 py-1 transition ${
                                emailLang === "he"
                                  ? "bg-[#053b2c] text-white"
                                  : "opacity-70 hover:opacity-100"
                              }`}
                            >
                              עברית
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCustomEmail(
                              emailLang === "he" && result.hebrewDisputeEmail
                                ? result.hebrewDisputeEmail
                                : result.disputeEmail
                            )
                          }
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            darkMode
                              ? "border-zinc-700 hover:bg-zinc-800"
                              : "border-zinc-300 hover:bg-stone-100"
                          }`}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset
                        </button>
                        <button
                          type="button"
                          onClick={copyEmail}
                          className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                            darkMode
                              ? "border-zinc-700 hover:bg-zinc-800"
                              : "border-zinc-300 hover:bg-stone-100"
                          }`}
                        >
                          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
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
                    <textarea
                      dir={emailLang === "he" ? "rtl" : "ltr"}
                      value={customEmail}
                      onChange={(e) => setCustomEmail(e.target.value)}
                      rows={13}
                      className={`w-full rounded-xl p-5 font-sans text-sm leading-relaxed outline-none ${
                        darkMode
                          ? "border border-zinc-800 bg-zinc-950/70 text-zinc-200 focus:border-emerald-500"
                          : "border border-zinc-200 bg-stone-50 text-zinc-800 focus:border-[#053b2c]"
                      }`}
                    />
                  </section>

                  <TransparencyPanel
                    mode={result.mode}
                    modelsUsed={result.modelsUsed}
                    tavilySources={result.tavilySources}
                    darkMode={darkMode}
                    currency={sym}
                    tokenUsage={result.tokenUsage}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Floating On-Topic AI Assistant */}
            <div className="print:hidden">
              <AskAssistant
                key={`${result.bill.id}-${result.totalDurationMs}`}
                result={result}
                darkMode={darkMode}
              />
            </div>
          </motion.div>
        )}
      </div>

      {pendingRedaction && (
        <PrivacyRedactorModal
          imageDataUrl={pendingRedaction.dataUrl}
          fileName={pendingRedaction.fileName}
          darkMode={darkMode}
          onCancel={() => setPendingRedaction(null)}
          onConfirm={(redactedDataUrl) => {
            const { fileName } = pendingRedaction;
            setPendingRedaction(null);
            void submitImagePayload(redactedDataUrl, "image/jpeg", fileName);
          }}
        />
      )}
    </main>
  );
}