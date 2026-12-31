"use client";

import { useState, useEffect, useMemo } from "react";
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
  AlertCircle,
  LayoutDashboard,
  Receipt,
  Sliders,
  Send,
  Eye,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import type { AnalysisResult, StreamEvent } from "@/app/api/analyze/route";
import { convertPdfToImage } from "@/lib/pdfToImage";
import { buildDisputeEmail } from "@/lib/disputeEmail";
import { TRANSLATIONS, type UiLang } from "@/lib/i18n";
import Navbar from "@/components/Navbar";
import HeroLanding from "@/components/HeroLanding";
import PipelineLoader, { type LiveStepState } from "@/components/PipelineLoader";
import AuditHeader from "@/components/AuditHeader";
import MeterCrossCheckCard from "@/components/MeterCrossCheckCard";
import FlaggedFeesTab from "@/components/FlaggedFeesTab";
import WhatIfSimulator from "@/components/WhatIfSimulator";
import DisputeTab from "@/components/DisputeTab";
import AskAssistant from "@/components/AskAssistant";
import InfoTip from "@/components/InfoTip";
import VisualEvidenceOverlay, { type EvidenceBox } from "@/components/VisualEvidenceOverlay";
import PrivacyRedactorModal from "@/components/PrivacyRedactorModal";
import PrintableAuditReport from "@/components/PrintableAuditReport";
import type { SavedAudit } from "@/components/BillHistoryPanel";

type TabId = "overview" | "fees" | "simulator" | "action";

const STEP_IDS = ["vision", "meter_crosscheck", "tavily", "verify_ml", "draft"];

function buildInitialLiveSteps(): LiveStepState[] {
  return STEP_IDS.map((id) => ({ id, status: "pending" }));
}

function createSavedAudit(auditResult: AnalysisResult): SavedAudit {
  return {
    id: `${Date.now()}-${auditResult.bill.id}`,
    savedAt: new Date().toLocaleDateString(),
    result: auditResult,
  };
}

function getAuditDateLabel(): string {
  return new Date().toLocaleDateString();
}

export default function Home() {
  const [uiLang, setUiLang] = useState<UiLang>("en");
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [pdfMetaLabel, setPdfMetaLabel] = useState<string | null>(null);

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

  const [loading, setLoading] = useState(false);
  const [liveSteps, setLiveSteps] = useState<LiveStepState[]>(() => buildInitialLiveSteps());
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [reportDate, setReportDate] = useState<string>("");
  const [history, setHistory] = useState<SavedAudit[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [activeEvidenceLabel, setActiveEvidenceLabel] = useState<string | null>(null);
  const [excludedFees, setExcludedFees] = useState<string[]>([]);
  const [customEmail, setCustomEmail] = useState<string>("");
  const [emailLang, setEmailLang] = useState<"en" | "he">("en");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const t = TRANSLATIONS[uiLang];
  const ArrowIcon = uiLang === "he" ? ArrowLeft : ArrowRight;

  // Hydrate persisted theme, language, and saved audits safely outside sync effect body
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedTheme = window.localStorage.getItem("wattwise-theme");
      if (savedTheme === "dark") setDarkMode(true);
      if (savedTheme === "light") setDarkMode(false);

      const savedLang = window.localStorage.getItem("wattwise-lang");
      if (savedLang === "he" || savedLang === "en") setUiLang(savedLang);

      try {
        const savedHist = window.localStorage.getItem("wattwise-history");
        if (savedHist) setHistory(JSON.parse(savedHist));
      } catch {
        // Ignore corrupt storage
      }
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function changeLang(next: UiLang) {
    setUiLang(next);
    window.localStorage.setItem("wattwise-lang", next);
  }

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev;
      window.localStorage.setItem("wattwise-theme", next ? "dark" : "light");
      return next;
    });
  }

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

  function clearMeterPhoto() {
    setMeterFileName(null);
    setMeterPreviewUrl(null);
    setMeterBase64(null);
  }

  function resetToHome() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setResult(null);
    setUploadedName(null);
    setUploadedPreviewUrl(null);
    setPdfMetaLabel(null);
    setExcludedFees([]);
    setCustomEmail("");
    setActiveEvidenceLabel(null);
    setErrorMsg(null);
    setActiveTab("overview");
  }

  function getEmailForState(
    audit: AnalysisResult,
    nextExcluded: string[],
    lang: "en" | "he"
  ): string {
    if (nextExcluded.length === 0) {
      if (lang === "he" && audit.hebrewDisputeEmail) return audit.hebrewDisputeEmail;
      if (lang === "en" && audit.disputeEmail) return audit.disputeEmail;
    }
    return buildDisputeEmail(
      {
        bill: audit.bill,
        currency: audit.currency,
        meterCrossCheck: audit.meterCrossCheck,
        liveBenchmarkNote: audit.liveMarketBenchmark?.appliedToSavings
          ? audit.liveMarketBenchmark.benchmarkNote
          : undefined,
      },
      nextExcluded,
      lang
    );
  }

  function hydrateAudit(audit: AnalysisResult) {
    const preferredEmailLang: "en" | "he" =
      uiLang === "he" || audit.currency === "₪" ? "he" : "en";
    setResult(audit);
    setReportDate(getAuditDateLabel());
    setExcludedFees([]);
    setActiveEvidenceLabel(null);
    setEmailLang(preferredEmailLang);
    setCustomEmail(getEmailForState(audit, [], preferredEmailLang));
  }

  function getHistoryPayload() {
    return history.slice(0, 10).map((item) => ({
      provider: item.result.bill.provider,
      period: item.result.bill.period,
      currency: item.result.currency,
      ratePerKwh: item.result.bill.ratePerKwh,
      totalAmount: item.result.bill.totalAmount,
    }));
  }

  function updateStepState(id: string, patch: Partial<LiveStepState>) {
    setLiveSteps((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }

  async function callAnalyzeStream(payload: Record<string, unknown>) {
    setLiveSteps(buildInitialLiveSteps());
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/x-ndjson",
      },
      body: JSON.stringify({
        ...payload,
        preferredLang: uiLang,
        billHistory: getHistoryPayload(),
        stream: true,
      }),
    });

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: "Analysis failed." }));
      throw new Error(errData.error || "Analysis failed.");
    }

    if (contentType.includes("application/x-ndjson") && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalResult: AnalysisResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const evt = JSON.parse(line) as StreamEvent;
          if (evt.type === "step_start") {
            updateStepState(evt.id, { status: "running" });
          } else if (evt.type === "step_done") {
            updateStepState(evt.step.id, {
              status: evt.step.status,
              durationMs: evt.step.durationMs,
              detail: evt.step.detail,
            });
          } else if (evt.type === "result") {
            finalResult = evt.data;
          } else if (evt.type === "error") {
            throw new Error(evt.error || "Analysis failed.");
          }
        }
      }

      if (!finalResult) throw new Error("Incomplete response stream.");
      return finalResult;
    }

    return (await res.json()) as AnalysisResult;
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
    setActiveTab("overview");

    try {
      const [audit] = await Promise.all([
        callAnalyzeStream({
          billId,
          ...(meterBase64 ? { meterBase64, meterMime } : {}),
        }),
        // Brief minimum display so users can follow the streamed pipeline stages
        new Promise((r) => window.setTimeout(r, 420)),
      ]);
      hydrateAudit(audit);
      saveToHistory(audit);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error—please try again in a moment."
      );
    } finally {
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
    setActiveTab("overview");

    try {
      const audit = await callAnalyzeStream({
        imageBase64: base64,
        imageMime: mimeType,
        fileName: displayFileName,
        ...(meterBase64 ? { meterBase64, meterMime } : {}),
      });
      hydrateAudit(audit);
      saveToHistory(audit);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error while uploading the bill."
      );
    } finally {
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
      setLiveSteps(buildInitialLiveSteps());
      updateStepState("vision", { status: "running" });
      setUploadedName(`${file.name} (PDF…)`);
      try {
        const converted = await convertPdfToImage(file, 2);
        setPdfMetaLabel(
          `PDF converted (${converted.renderedPages}/${converted.totalPages} ${
            converted.totalPages === 1 ? "page" : "pages"
          })`
        );
        if (redactBeforeUpload) {
          setLoading(false);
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

  function toggleFee(label: string) {
    if (!result) return;
    setExcludedFees((prev) => {
      const next = prev.includes(label)
        ? prev.filter((item) => item !== label)
        : [...prev, label];
      setCustomEmail(getEmailForState(result, next, emailLang));
      return next;
    });
  }

  function selectAllFees() {
    if (!result) return;
    setExcludedFees([]);
    setCustomEmail(getEmailForState(result, [], emailLang));
  }

  function clearAllFees() {
    if (!result) return;
    const allDisputable = result.bill.lineItems
      .filter((i) => i.disputable)
      .map((i) => i.label);
    setExcludedFees(allDisputable);
    setCustomEmail(getEmailForState(result, allDisputable, emailLang));
  }

  function switchEmailLang(nextLang: "en" | "he") {
    if (!result) return;
    setEmailLang(nextLang);
    setCustomEmail(getEmailForState(result, excludedFees, nextLang));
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
    if (!result || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(result.plainEnglishSummary);
    utter.lang = "en-US";
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  const cardClass = darkMode
    ? "border-zinc-800 bg-[#11181c] text-zinc-100"
    : "border-zinc-200/90 bg-white text-zinc-900 shadow-sm";

  const sym = result?.currency || "$";
  const activeBillPreviewUrl = uploadedPreviewUrl || result?.bill.previewImageUrl || null;
  const activeMeterPreviewUrl = meterPreviewUrl || result?.bill.demoMeterImageUrl || null;

  const tabs: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: t.audit.tabs.overview, icon: LayoutDashboard },
    { id: "fees", label: t.audit.tabs.fees, icon: Receipt },
    { id: "simulator", label: t.audit.tabs.simulator, icon: Sliders },
    { id: "action", label: t.audit.tabs.action, icon: Send },
  ];

  const overviewEvidenceBoxes: EvidenceBox[] = result
    ? result.bill.lineItems
        .filter(
          (item): item is typeof item & { bbox: [number, number, number, number] } =>
            Boolean(item.bbox)
        )
        .map((item) => ({
          label: item.label,
          amount: `${sym}${item.amount.toFixed(2)}`,
          bbox: item.bbox,
          variant:
            item.disputable && !excludedFees.includes(item.label)
              ? "danger"
              : "ok",
        }))
    : [];

  return (
    <>
      <main
        dir={t.dir}
        className={`min-h-screen transition-colors duration-200 print:hidden ${
          darkMode ? "bg-[#090f11] text-zinc-100" : "bg-[#f1f3ef] text-zinc-900"
        } ${largeText ? "text-lg" : "text-base"}`}
      >
        <Navbar
          uiLang={uiLang}
          onChangeLang={changeLang}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          largeText={largeText}
          onToggleLargeText={() => setLargeText((v) => !v)}
          hasResult={Boolean(result)}
          loading={loading}
          onPrint={() => window.print()}
          onResetHome={resetToHome}
        />

        <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6 sm:py-10">
          {errorMsg && (
            <div
              role="alert"
              className="mb-6 flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-500"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!result && !loading && (
            <HeroLanding
              uiLang={uiLang}
              darkMode={darkMode}
              cardClass={cardClass}
              redactBeforeUpload={redactBeforeUpload}
              onToggleRedact={setRedactBeforeUpload}
              meterFileName={meterFileName}
              meterPreviewUrl={meterPreviewUrl}
              hasMeter={Boolean(meterBase64)}
              onBillFile={handleFile}
              onMeterFile={handleMeterFile}
              onClearMeter={clearMeterPhoto}
              onRunSample={runAudit}
              history={history}
              onSelectHistory={(audit) => {
                setUploadedPreviewUrl(null);
                setPdfMetaLabel(null);
                hydrateAudit(audit.result);
                setActiveTab("overview");
              }}
              onClearHistory={clearHistory}
            />
          )}

          <AnimatePresence>
            {loading && (
              <PipelineLoader
                billLabel={uploadedName}
                steps={liveSteps}
                darkMode={darkMode}
                cardClass={cardClass}
                uiLang={uiLang}
              />
            )}
          </AnimatePresence>

          {result && !loading && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <AuditHeader
                result={result}
                liveMetrics={liveMetrics}
                darkMode={darkMode}
                cardClass={cardClass}
                uiLang={uiLang}
                speaking={speaking}
                onToggleReadAloud={toggleReadAloud}
              />

              {/* Tab Navigation */}
              <nav
                className={`flex flex-wrap gap-1.5 rounded-2xl border p-1.5 ${cardClass}`}
                aria-label="Audit sections"
              >
                {tabs.map((tab) => {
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
                      aria-current={isActive ? "page" : undefined}
                      className={`relative flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:px-4 sm:text-sm ${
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
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="whitespace-nowrap">{tab.label}</span>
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
                    {result.meterCrossCheck?.performed && (
                      <MeterCrossCheckCard
                        meterCheck={result.meterCrossCheck}
                        imageUrl={activeMeterPreviewUrl}
                        currency={sym}
                        darkMode={darkMode}
                        cardClass={cardClass}
                        uiLang={uiLang}
                        onGoToDispute={() => setActiveTab("action")}
                      />
                    )}

                    {activeBillPreviewUrl && (
                      <section className={`rounded-2xl border p-5 sm:p-6 ${cardClass}`}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Eye className="h-5 w-5 text-teal-600" />
                            <h2 className="text-base font-bold">
                              {t.audit.visionCardTitle}
                            </h2>
                          </div>
                          {pdfMetaLabel ? (
                            <span className="rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-bold text-teal-600">
                              {pdfMetaLabel}
                            </span>
                          ) : (
                            !uploadedPreviewUrl && (
                              <span className="rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600">
                                {t.audit.samplePreviewBadge}
                              </span>
                            )
                          )}
                        </div>
                        <div className="grid items-start gap-5 md:grid-cols-12">
                          <div className="md:col-span-6">
                            <VisualEvidenceOverlay
                              imageUrl={activeBillPreviewUrl}
                              alt="Electricity bill visual evidence preview"
                              maxHeightClass="max-h-96"
                              darkMode={darkMode}
                              boxes={overviewEvidenceBoxes}
                              activeLabel={activeEvidenceLabel}
                              onSelectBox={(lbl) => setActiveEvidenceLabel(lbl)}
                              uiLang={uiLang}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-sm md:col-span-6">
                            {[
                              [t.audit.fieldProvider, result.bill.provider],
                              [t.audit.fieldLanguage, result.detectedLanguage],
                              [t.audit.fieldUsage, `${result.bill.kwhUsed} kWh`],
                              [
                                t.audit.fieldRate,
                                `${sym}${result.bill.ratePerKwh.toFixed(3)}/kWh`,
                              ],
                              [
                                t.audit.fieldTotal,
                                `${sym}${result.bill.totalAmount.toFixed(2)}`,
                              ],
                              [
                                t.audit.fieldRecommended,
                                result.bill.recommendedPlanName,
                              ],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className={`rounded-xl border p-3.5 ${
                                  darkMode
                                    ? "border-zinc-800 bg-zinc-950/70"
                                    : "border-zinc-200 bg-stone-50"
                                }`}
                              >
                                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                                  {k}
                                </div>
                                <div className="mt-1 font-bold leading-snug">{v}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}

                    <section
                      className={`rounded-2xl border p-5 sm:p-6 ${
                        darkMode
                          ? "border-teal-900/70 bg-teal-950/25"
                          : "border-teal-200 bg-teal-50/55"
                      }`}
                    >
                      <h2 className="flex items-center gap-1.5 text-base font-bold">
                        {t.audit.summaryTitle}
                        <InfoTip darkMode={darkMode} text={t.audit.summaryTip} />
                      </h2>
                      <p dir="ltr" className="mt-2 leading-relaxed">
                        {result.plainEnglishSummary}
                      </p>
                    </section>

                    <div className="grid gap-6 lg:grid-cols-12">
                      <section className={`rounded-2xl border p-5 sm:p-6 lg:col-span-8 ${cardClass}`}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="text-base font-bold">
                              {t.audit.forecastTitle}
                            </h2>
                            <p className={`text-xs ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>
                              {t.audit.forecastSub}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-xs font-semibold">
                            <span className="flex items-center gap-1.5">
                              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                              {t.audit.forecastCurrent}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                              {t.audit.forecastOptimized}
                            </span>
                          </div>
                        </div>
                        <div dir="ltr" className="h-64 w-full">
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
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke={darkMode ? "#27272a" : "#e4e4e7"}
                              />
                              <XAxis
                                dataKey="month"
                                stroke={darkMode ? "#a1a1aa" : "#71717a"}
                                fontSize={12}
                              />
                              <YAxis
                                stroke={darkMode ? "#a1a1aa" : "#71717a"}
                                fontSize={12}
                                tickFormatter={(v) => `${sym}${v}`}
                              />
                              <Tooltip
                                formatter={(v) => [`${sym}${v}`, ""]}
                                contentStyle={{
                                  borderRadius: "10px",
                                  border: darkMode
                                    ? "1px solid #27272a"
                                    : "1px solid #e4e4e7",
                                  backgroundColor: darkMode ? "#090f11" : "#ffffff",
                                  color: darkMode ? "#f4f4f5" : "#18181b",
                                }}
                              />
                              <Area
                                type="monotone"
                                dataKey="current"
                                name={t.audit.forecastCurrent}
                                stroke="#d97706"
                                strokeWidth={2.5}
                                fill="url(#cCur)"
                              />
                              <Area
                                type="monotone"
                                dataKey="optimized"
                                name={t.audit.forecastOptimized}
                                stroke="#0f766e"
                                strokeWidth={2.5}
                                fill="url(#cOpt)"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </section>

                      <section
                        className={`flex flex-col justify-between rounded-2xl border p-5 sm:p-6 lg:col-span-4 ${cardClass}`}
                      >
                        <div>
                          <h2 className="text-base font-bold">
                            {t.audit.nextStepsTitle}
                          </h2>
                          <ul dir="ltr" className="mt-4 space-y-3 text-sm">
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
                          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                        >
                          {t.audit.goToDispute} <ArrowIcon className="h-3.5 w-3.5" />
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
                  >
                    <FlaggedFeesTab
                      result={result}
                      billPreviewUrl={activeBillPreviewUrl}
                      excludedFees={excludedFees}
                      onToggleFee={toggleFee}
                      onSelectAll={selectAllFees}
                      onClearAll={clearAllFees}
                      onOpenSimulator={() => setActiveTab("simulator")}
                      darkMode={darkMode}
                      cardClass={cardClass}
                      uiLang={uiLang}
                    />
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
                      uiLang={uiLang}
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
                  >
                    <DisputeTab
                      result={result}
                      emailLang={emailLang}
                      customEmail={customEmail}
                      onChangeEmail={setCustomEmail}
                      onSwitchEmailLang={switchEmailLang}
                      onResetEmail={() =>
                        setCustomEmail(getEmailForState(result, [], emailLang))
                      }
                      darkMode={darkMode}
                      cardClass={cardClass}
                      uiLang={uiLang}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <AskAssistant
                key={`${result.bill.id}-${result.totalDurationMs}`}
                result={result}
                darkMode={darkMode}
                uiLang={uiLang}
              />
            </motion.div>
          )}
        </div>

        {pendingRedaction && (
          <PrivacyRedactorModal
            imageDataUrl={pendingRedaction.dataUrl}
            fileName={pendingRedaction.fileName}
            darkMode={darkMode}
            uiLang={uiLang}
            onCancel={() => setPendingRedaction(null)}
            onConfirm={(redactedDataUrl) => {
              const { fileName } = pendingRedaction;
              setPendingRedaction(null);
              void submitImagePayload(redactedDataUrl, "image/jpeg", fileName);
            }}
          />
        )}
      </main>

      {result && (
        <PrintableAuditReport
          result={result}
          liveMetrics={liveMetrics}
          excludedFees={excludedFees}
          customEmail={customEmail}
          emailLang={emailLang}
          uiLang={uiLang}
          reportDate={reportDate}
        />
      )}
    </>
  );
}