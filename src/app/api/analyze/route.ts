import { NextResponse } from "next/server";
import OpenAI from "openai";
import { SAMPLE_BILLS, SampleBill } from "@/lib/sampleBills";
import {
  verifyBillMath,
  BillVerification,
  toSafeNumber,
  sanitizeLineItems,
  sanitizeBbox,
} from "@/lib/verifyBill";
import {
  scoreBillAnomaly,
  forecastNext12Months,
  callRemoteMlService,
} from "@/lib/mlInference";
import {
  extractLiveMarketBenchmark,
  TavilySourceItem,
  LiveMarketBenchmark,
} from "@/lib/tavilyMarket";
import { buildDisputeEmail } from "@/lib/disputeEmail";

// Prevents Vercel from timing out at 10s when Nemotron Vision + Auto-Repair run
export const maxDuration = 60;

// Official Nebius Token Factory pricing ($ per 1M tokens)
const SUPER_VL_IN_USD_PER_M = 0.3;
const SUPER_VL_OUT_USD_PER_M = 0.9;
const LIGHTNING_IN_USD_PER_M = 0.06;
const LIGHTNING_OUT_USD_PER_M = 0.24;

export interface ForecastPoint {
  month: string;
  current: number;
  optimized: number;
}

export interface PipelineStep {
  id: string;
  label: string;
  status: "completed" | "repaired" | "skipped" | "fallback";
  durationMs: number;
  detail: string;
  model?: string;
}

export interface MeterCrossCheck {
  performed: boolean;
  meterType: string;
  billedReadingKwh: number;
  actualMeterReadingKwh: number;
  discrepancyKwh: number;
  estimatedOverchargeAmount: number;
  readingBasis: "estimated" | "actual" | "unknown";
  status: "overbilled" | "verified" | "underbilled" | "unreadable";
  explanation: string;
  meterSerialOnBill?: string | null;
  meterSerialOnDevice?: string | null;
  serialMatch?: boolean | null;
  meterDisplayBbox?: [number, number, number, number] | null;
}

export interface RepairDiff {
  beforeSum: number;
  afterSum: number;
  beforeDelta: number;
  afterDelta: number;
  improved: boolean;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
}

export interface DriftAlert {
  previousPeriod: string;
  rateChangePct: number;
  totalChangePct: number;
  billsCompared: number;
  avgPriorRate?: number;
  direction: "up" | "down";
  message: string;
}

export interface AnalysisResult {
  mode: "live" | "demo";
  currency: string;
  detectedLanguage: string;
  modelsUsed: string[];
  bill: SampleBill;
  verification: BillVerification;
  anomalyScore: number;
  anomalyLabel: "Low" | "Moderate" | "High";
  disputableTotal: number;
  annualSavings: number;
  monthlySavings: number;
  forecast: ForecastPoint[];
  plainEnglishSummary: string;
  disputeEmail: string;
  hebrewDisputeEmail?: string;
  actionChecklist: string[];
  tavilySources: string[];
  tavilyItems?: TavilySourceItem[];
  liveMarketBenchmark?: LiveMarketBenchmark;
  pipelineTrace: PipelineStep[];
  mlDiagnostics: {
    rateDeviationPct: number;
    usageZScore: number;
    method: string;
  };
  meterCrossCheck?: MeterCrossCheck;
  repairDiff?: RepairDiff;
  tokenUsage?: TokenUsage;
  driftAlert?: DriftAlert;
  totalDurationMs: number;
  note?: string;
}

export type StreamEvent =
  | { type: "step_start"; id: string; label: string }
  | { type: "step_done"; step: PipelineStep }
  | { type: "result"; data: AnalysisResult }
  | { type: "error"; error: string };

interface PriorBillSummary {
  provider?: string;
  period?: string;
  currency?: string;
  ratePerKwh?: number;
  totalAmount?: number;
}

interface AnalyzeRequestBody {
  billId?: string;
  imageBase64?: string;
  imageMime?: string;
  fileName?: string;
  meterBase64?: string;
  meterMime?: string;
  previousBill?: PriorBillSummary;
  billHistory?: PriorBillSummary[];
  preferredLang?: "en" | "he";
  stream?: boolean;
}

// Per-serverless-instance sliding-window rate limiter (12 req/min per IP, 60 global cap).
// Note: In serverless deployments, each warm instance tracks its own window independently.
const IP_WINDOW_MS = 60_000;
const IP_LIMIT = 12;
const GLOBAL_LIMIT = 60;
const ipHits = new Map<string, number[]>();
let globalHits: number[] = [];

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < IP_WINDOW_MS);
  if (globalHits.length >= GLOBAL_LIMIT) return true;

  const recentIp = (ipHits.get(ip) || []).filter((t) => now - t < IP_WINDOW_MS);
  if (recentIp.length >= IP_LIMIT) {
    ipHits.set(ip, recentIp);
    return true;
  }

  recentIp.push(now);
  ipHits.set(ip, recentIp);
  globalHits.push(now);

  // Periodic lightweight cleanup to keep map bounded
  if (ipHits.size > 500) {
    for (const [key, timestamps] of ipHits.entries()) {
      const alive = timestamps.filter((t) => now - t < IP_WINDOW_MS);
      if (alive.length === 0) ipHits.delete(key);
      else ipHits.set(key, alive);
    }
  }
  return false;
}

function addUsage(
  acc: TokenUsage,
  usage: { prompt_tokens?: number; completion_tokens?: number } | undefined,
  inRatePerM: number,
  outRatePerM: number
) {
  if (!usage) return;
  const p = Number(usage.prompt_tokens) || 0;
  const c = Number(usage.completion_tokens) || 0;
  acc.promptTokens += p;
  acc.completionTokens += c;
  acc.estimatedCostUsd +=
    (p / 1_000_000) * inRatePerM + (c / 1_000_000) * outRatePerM;
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function normalizeProvider(name?: string): string {
  return (name || "").toLowerCase().replace(/[^a-z0-9\u0590-\u05FF]+/g, " ").trim();
}

function detectMultiBillDrift(
  currentBill: SampleBill,
  currency: string,
  candidates: PriorBillSummary[]
): DriftAlert | undefined {
  const currentProv = normalizeProvider(currentBill.provider);
  const matchingPriors = candidates.filter((p) => {
    if (!p || p.currency !== currency) return false;
    if (normalizeProvider(p.provider) !== currentProv) return false;
    const rate = toSafeNumber(p.ratePerKwh, 0);
    if (rate <= 0) return false;
    // Ignore exact duplicate snapshots (same period & total)
    const total = toSafeNumber(p.totalAmount, 0);
    const samePeriod =
      Boolean(p.period) &&
      p.period?.trim().toLowerCase() === currentBill.period.trim().toLowerCase();
    const sameTotal = Math.abs(total - currentBill.totalAmount) < 0.05;
    if (samePeriod && sameTotal) return false;
    return true;
  });

  if (matchingPriors.length === 0) return undefined;

  const latest = matchingPriors[0];
  const prevRate = toSafeNumber(latest.ratePerKwh, 0);
  const prevTotal = toSafeNumber(latest.totalAmount, 0);
  const avgPriorRate =
    matchingPriors.reduce((sum, p) => sum + toSafeNumber(p.ratePerKwh, 0), 0) /
    matchingPriors.length;

  const rateChangePct = Math.round(((currentBill.ratePerKwh - prevRate) / prevRate) * 100);
  const totalChangePct =
    prevTotal > 0
      ? Math.round(((currentBill.totalAmount - prevTotal) / prevTotal) * 100)
      : 0;

  if (rateChangePct >= 3 || totalChangePct >= 10) {
    const billsLabel =
      matchingPriors.length > 1
        ? `across ${matchingPriors.length} prior bills (avg ${currency}${avgPriorRate.toFixed(3)}/kWh)`
        : `vs. ${latest.period || "prior saved bill"}`;
    return {
      previousPeriod: latest.period || "prior saved bill",
      rateChangePct,
      totalChangePct,
      billsCompared: matchingPriors.length,
      avgPriorRate: Number(avgPriorRate.toFixed(3)),
      direction: "up",
      message: `Cross-Bill Drift Alert: Rate/kWh changed ${rateChangePct >= 0 ? "+" : ""}${rateChangePct}% and total bill changed ${totalChangePct >= 0 ? "+" : ""}${totalChangePct}% (${billsLabel}).`,
    };
  }

  if (rateChangePct <= -5) {
    return {
      previousPeriod: latest.period || "prior saved bill",
      rateChangePct,
      totalChangePct,
      billsCompared: matchingPriors.length,
      avgPriorRate: Number(avgPriorRate.toFixed(3)),
      direction: "down",
      message: `Positive Rate Shift: Your rate/kWh dropped ${Math.abs(rateChangePct)}% compared to ${latest.period || "your prior saved bill"}.`,
    };
  }

  return undefined;
}

async function runTrainedMLAnalysis(bill: SampleBill) {
  const disputableTotal = bill.lineItems
    .filter((item) => item.disputable)
    .reduce((sum, item) => sum + toSafeNumber(item.amount, 0), 0);

  // Keep regulated non-disputable delivery charges AND taxes in optimizedMonthly
  const nonSwitchableFixed = bill.lineItems
    .filter(
      (item) =>
        item.category === "tax" ||
        (item.category === "delivery" && !item.disputable)
    )
    .reduce((sum, item) => sum + toSafeNumber(item.amount, 0), 0);

  const optimizedEnergyCost = bill.kwhUsed * bill.recommendedRate;
  const optimizedMonthly = Math.max(
    0,
    Math.round((optimizedEnergyCost + nonSwitchableFixed) * 100) / 100
  );
  const monthlySavings = Math.max(
    0,
    Math.round((bill.totalAmount - optimizedMonthly) * 100) / 100
  );
  const annualSavings = Math.round(monthlySavings * 12 * 100) / 100;

  const effectiveCurrentRate =
    bill.kwhUsed > 0 ? bill.totalAmount / bill.kwhUsed : bill.ratePerKwh;
  const effectiveOptimizedRate =
    bill.kwhUsed > 0 ? optimizedMonthly / bill.kwhUsed : bill.recommendedRate;

  const remote = await callRemoteMlService({
    usageKwh: bill.kwhUsed,
    totalAmount: bill.totalAmount,
    unitRate: bill.ratePerKwh,
    benchmarkRate: bill.regionalAvgRate,
    disputableTotal,
  });

  if (remote) {
    const score = Math.min(99, Math.max(5, Math.round(remote.score)));
    const anomalyLabel: "Low" | "Moderate" | "High" =
      score >= 70 ? "High" : score >= 40 ? "Moderate" : "Low";

    const optScale =
      effectiveCurrentRate > 0 ? effectiveOptimizedRate / effectiveCurrentRate : 1;
    const forecast: ForecastPoint[] = remote.forecast.map((pt) => ({
      month: pt.month,
      current: Math.round(pt.projectedCost),
      optimized: Math.round(pt.projectedCost * optScale),
    }));

    return {
      anomalyScore: score,
      anomalyLabel,
      disputableTotal: Math.round(disputableTotal * 100) / 100,
      monthlySavings,
      annualSavings,
      forecast,
      mlDiagnostics: {
        rateDeviationPct: remote.rateDeviationPct,
        usageZScore: remote.usageZScore,
        method: remote.method,
      },
    };
  }

  const anomaly = scoreBillAnomaly({
    usageKwh: bill.kwhUsed,
    totalAmount: bill.totalAmount,
    unitRate: bill.ratePerKwh,
    benchmarkRate: bill.regionalAvgRate,
    disputableTotal,
  });

  const combinedScore = Math.min(99, Math.max(5, Math.round(anomaly.score)));
  const anomalyLabel: "Low" | "Moderate" | "High" =
    combinedScore >= 70 ? "High" : combinedScore >= 40 ? "Moderate" : "Low";

  const currentSeries = forecastNext12Months({
    currentKwh: bill.kwhUsed,
    unitRate: effectiveCurrentRate,
  });
  const optimizedSeries = forecastNext12Months({
    currentKwh: bill.kwhUsed,
    unitRate: effectiveOptimizedRate,
  });

  const forecast: ForecastPoint[] = currentSeries.map((pt, idx) => ({
    month: pt.month,
    current: Math.round(pt.projectedCost),
    optimized: Math.round(optimizedSeries[idx]?.projectedCost ?? pt.projectedCost),
  }));

  return {
    anomalyScore: combinedScore,
    anomalyLabel,
    disputableTotal: Math.round(disputableTotal * 100) / 100,
    monthlySavings,
    annualSavings,
    forecast,
    mlDiagnostics: {
      rateDeviationPct: anomaly.rateDeviationPct,
      usageZScore: anomaly.usageZScore,
      method: anomaly.method,
    },
  };
}

async function executeAnalysisPipeline(
  body: AnalyzeRequestBody,
  emit?: (event: StreamEvent) => void
): Promise<AnalysisResult> {
  const totalStart = Date.now();
  const pipelineTrace: PipelineStep[] = [];
  const tokenUsage: TokenUsage = {
    promptTokens: 0,
    completionTokens: 0,
    estimatedCostUsd: 0,
  };

  const pushStep = (step: PipelineStep) => {
    pipelineTrace.push(step);
    emit?.({ type: "step_done", step });
  };

  const imageBase64 = body.imageBase64;
  const imageMime = body.imageMime || "image/png";
  const fileName = body.fileName;
  const meterBase64 = body.meterBase64;
  const meterMime = body.meterMime || "image/jpeg";
  const preferredLang = body.preferredLang === "he" ? "he" : "en";

  const priorCandidates: PriorBillSummary[] = Array.isArray(body.billHistory)
    ? body.billHistory
    : body.previousBill
    ? [body.previousBill]
    : [];

  const sampleBill =
    SAMPLE_BILLS.find((b) => b.id === body.billId) || SAMPLE_BILLS[0];
  let bill: SampleBill = {
    ...sampleBill,
    lineItems: sampleBill.lineItems.map((i) => ({ ...i })),
  };
  let currency = bill.currency || "$";
  let detectedLanguage = bill.language || "English";
  let note: string | undefined;
  let wasRepaired = false;
  let repairDiff: RepairDiff | undefined;
  let meterCrossCheck: MeterCrossCheck | undefined;

  const hasNebius = Boolean(
    process.env.NEBIUS_API_KEY &&
      !process.env.NEBIUS_API_KEY.includes("your_nebius_key")
  );
  const hasTavily = Boolean(
    process.env.TAVILY_API_KEY &&
      !process.env.TAVILY_API_KEY.includes("your_tavily_key")
  );

  const client = hasNebius
    ? new OpenAI({
        baseURL: "https://api.tokenfactory.nebius.com/v1/",
        apiKey: process.env.NEBIUS_API_KEY,
      })
    : null;

  // Stage 1: Vision Extraction + Verified Auto-Repair Loop
  emit?.({ type: "step_start", id: "vision", label: "Multimodal Bill Extraction" });
  const visionStart = Date.now();
  if (imageBase64) {
    if (client) {
      try {
        const extractPrompt = `You are an expert multilingual utility bill auditor (including Hebrew RTL bills from Israel Electric / חברת החשמל and private suppliers, plus US/EU bills).
Extract the bill into STRICT JSON ONLY with keys:
- detectedLanguage (string, e.g. 'English', 'Hebrew (RTL)')
- currencySymbol (e.g. '₪', '$', '€', '£')
- provider (English string)
- period (string)
- kwhUsed (number)
- totalAmount (number)
- ratePerKwh (number)
- regionalAvgRate (number)
- recommendedRate (number)
- recommendedPlanName (string)
- readingBasis ('estimated' | 'actual' | 'unknown'; note Hebrew 'הערכה' = 'estimated', 'קריאה' = 'actual')
- meterSerial (string or null, if printed on the bill)
- billedReadingKwh (number or null, ending meter reading printed on the bill)
- lineItems (array of { label: string (English, may include original term in parentheses), amount: number, category: 'energy'|'delivery'|'surcharge'|'tax', disputable: boolean, note: string, bbox?: [ymin, xmin, ymax, xmax] normalized 0..1000 })
Never fabricate personal IDs or account numbers. Ensure lineItems amounts are plain numbers.`;

        const visionRes = await client.chat.completions.create({
          model: "nvidia/Nemotron-3.5-Super-VL",
          temperature: 0.1,
          max_tokens: 1100,
          messages: [
            { role: "system", content: extractPrompt },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Read this electricity bill image and return only the JSON object.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:${imageMime};base64,${imageBase64}`,
                  },
                },
              ],
            },
          ],
        });

        addUsage(
          tokenUsage,
          visionRes.usage,
          SUPER_VL_IN_USD_PER_M,
          SUPER_VL_OUT_USD_PER_M
        );

        const parsed = parseJsonObject(
          visionRes.choices[0]?.message?.content || ""
        );
        if (parsed) {
          currency = String(parsed.currencySymbol || "$");
          detectedLanguage = String(
            parsed.detectedLanguage || "Auto-detected"
          );
          const sanitizedItems = sanitizeLineItems(parsed.lineItems);
          const readingBasis =
            parsed.readingBasis === "estimated" ||
            parsed.readingBasis === "actual"
              ? parsed.readingBasis
              : "unknown";
          const meterSerial = parsed.meterSerial
            ? String(parsed.meterSerial).trim()
            : undefined;
          const billedReadingKwh =
            parsed.billedReadingKwh != null
              ? toSafeNumber(parsed.billedReadingKwh, 0) || undefined
              : undefined;

          bill = {
            id: "uploaded-bill",
            title: fileName || "Uploaded Electricity Bill",
            subtitle: `${detectedLanguage} • Extracted by Nemotron 3.5 Super VL`,
            provider: String(parsed.provider || "Utility Provider"),
            period: String(parsed.period || "Latest Billing Cycle"),
            kwhUsed: toSafeNumber(parsed.kwhUsed, 600) || 600,
            ratePerKwh: toSafeNumber(parsed.ratePerKwh, 0.2) || 0.2,
            regionalAvgRate:
              toSafeNumber(parsed.regionalAvgRate, 0.16) || 0.16,
            totalAmount: toSafeNumber(parsed.totalAmount, 120) || 120,
            recommendedPlanName: String(
              parsed.recommendedPlanName || "Lower Fixed-Rate Plan"
            ),
            recommendedRate:
              toSafeNumber(parsed.recommendedRate, 0.15) || 0.15,
            currency,
            language: detectedLanguage,
            readingBasis,
            meterSerial,
            billedReadingKwh,
            lineItems:
              sanitizedItems.length > 0 ? sanitizedItems : bill.lineItems,
          };

          pushStep({
            id: "vision",
            label: "Multimodal Bill Extraction",
            status: "completed",
            durationMs: Date.now() - visionStart,
            detail: `Extracted ${bill.lineItems.length} line items (${detectedLanguage}, ${currency})`,
            model: "nvidia/Nemotron-3.5-Super-VL",
          });

          // Self-verifying math auto-repair loop (keeps Pass 2 ONLY if error decreases)
          const firstCheck = verifyBillMath(bill, currency);
          if (firstCheck.status === "warning") {
            const repairStart = Date.now();
            const repairRes = await client.chat.completions.create({
              model: "nvidia/Nemotron-3.5-Super-VL",
              temperature: 0.0,
              max_tokens: 1100,
              messages: [
                { role: "system", content: extractPrompt },
                {
                  role: "user",
                  content: [
                    {
                      type: "text",
                      text: `Your previous extraction had lineItems summing to ${currency}${firstCheck.lineItemsSum.toFixed(2)}, which did not match totalAmount ${currency}${bill.totalAmount.toFixed(2)} (delta ${currency}${firstCheck.deltaAmount.toFixed(2)}). Re-read the image carefully to fix any missed taxes/VAT (מע"מ), riders, rounding, kwhUsed, or ratePerKwh and return STRICT JSON ONLY.`,
                    },
                    {
                      type: "image_url",
                      image_url: {
                        url: `data:${imageMime};base64,${imageBase64}`,
                      },
                    },
                  ],
                },
              ],
            });

            addUsage(
              tokenUsage,
              repairRes.usage,
              SUPER_VL_IN_USD_PER_M,
              SUPER_VL_OUT_USD_PER_M
            );

            const repaired = parseJsonObject(
              repairRes.choices[0]?.message?.content || ""
            );
            const repairedItems = sanitizeLineItems(repaired?.lineItems);

            if (repaired && repairedItems.length > 0) {
              const candidateBill: SampleBill = {
                ...bill,
                totalAmount:
                  toSafeNumber(repaired.totalAmount, bill.totalAmount) ||
                  bill.totalAmount,
                kwhUsed:
                  toSafeNumber(repaired.kwhUsed, bill.kwhUsed) || bill.kwhUsed,
                ratePerKwh:
                  toSafeNumber(repaired.ratePerKwh, bill.ratePerKwh) ||
                  bill.ratePerKwh,
                lineItems: repairedItems,
              };
              const secondCheck = verifyBillMath(candidateBill, currency, true);
              const improved =
                Math.abs(secondCheck.deltaAmount) <
                Math.abs(firstCheck.deltaAmount);

              repairDiff = {
                beforeSum: firstCheck.lineItemsSum,
                afterSum: secondCheck.lineItemsSum,
                beforeDelta: firstCheck.deltaAmount,
                afterDelta: secondCheck.deltaAmount,
                improved,
              };

              if (improved) {
                bill = candidateBill;
                wasRepaired = true;
              }

              pushStep({
                id: "repair",
                label: "Vision Math Auto-Repair",
                status: improved ? "repaired" : "fallback",
                durationMs: Date.now() - repairStart,
                detail: improved
                  ? `Delta reduced: ${currency}${Math.abs(firstCheck.deltaAmount).toFixed(2)} → ${currency}${Math.abs(secondCheck.deltaAmount).toFixed(2)}`
                  : `Kept Pass 1 (Pass 2 delta ${currency}${Math.abs(secondCheck.deltaAmount).toFixed(2)} was not lower than ${currency}${Math.abs(firstCheck.deltaAmount).toFixed(2)})`,
                model: "nvidia/Nemotron-3.5-Super-VL",
              });
            } else {
              pushStep({
                id: "repair",
                label: "Vision Math Auto-Repair",
                status: "fallback",
                durationMs: Date.now() - repairStart,
                detail: "Pass 2 returned invalid JSON; kept Pass 1 extraction",
                model: "nvidia/Nemotron-3.5-Super-VL",
              });
            }
          }
        } else {
          bill = {
            ...bill,
            lineItems: bill.lineItems.map((item) => ({ ...item, bbox: undefined })),
          };
          pushStep({
            id: "vision",
            label: "Multimodal Bill Extraction",
            status: "fallback",
            durationMs: Date.now() - visionStart,
            detail: "Model returned non-JSON output; using fallback bill structure",
            model: "nvidia/Nemotron-3.5-Super-VL",
          });
        }
      } catch (err) {
        const status =
          typeof err === "object" && err !== null && "status" in err
            ? Number((err as { status?: unknown }).status)
            : undefined;
        const rawMsg =
          err instanceof Error ? err.message : "Unknown vision error";
        const safeMsg = rawMsg.replace(/Bearer\s+\S+/gi, "[redacted]").slice(0, 140);
        const reason = status ? `HTTP ${status}: ${safeMsg}` : safeMsg;

        bill = {
          ...bill,
          lineItems: bill.lineItems.map((item) => ({ ...item, bbox: undefined })),
        };
        note = `Vision API call failed (${reason})—showing fallback analysis.`;
        pushStep({
          id: "vision",
          label: "Multimodal Bill Extraction",
          status: "fallback",
          durationMs: Date.now() - visionStart,
          detail: `Vision error (${reason}); switched to fallback analysis`,
          model: "nvidia/Nemotron-3.5-Super-VL",
        });
      }
    } else {
      bill = {
        ...bill,
        lineItems: bill.lineItems.map((item) => ({ ...item, bbox: undefined })),
      };
      note =
        "Uploaded in Demo Mode! Add your NEBIUS_API_KEY in Vercel Environment Variables and Redeploy to extract real bills live with Nemotron 3.5 Super VL.";
      pushStep({
        id: "vision",
        label: "Multimodal Bill Extraction",
        status: "skipped",
        durationMs: Date.now() - visionStart,
        detail: "Demo Mode active (awaiting NEBIUS_API_KEY)",
      });
    }
  } else {
    pushStep({
      id: "vision",
      label: "Sample Bill Loaded",
      status: "completed",
      durationMs: Date.now() - visionStart,
      detail: `Loaded "${bill.title}" (${bill.lineItems.length} line items, ${detectedLanguage})`,
    });
  }

  // Stage 1B: Multi-Image Physical Meter Photo Cross-Check
  const shouldRunDemoMeter =
    !client &&
    !meterBase64 &&
    (bill.id === "iec-hebrew-estimated" || bill.id === "residential-overcharge");

  emit?.({
    type: "step_start",
    id: "meter_crosscheck",
    label: "Multi-Image Meter Cross-Check",
  });
  const meterStart = Date.now();
  if (meterBase64 || shouldRunDemoMeter) {
    if (client && meterBase64) {
      try {
        const userContent: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
          {
            type: "text",
            text: imageBase64
              ? `Compare Image 1 (electricity bill from ${bill.provider}, billed usage ${bill.kwhUsed} kWh at ${currency}${bill.ratePerKwh.toFixed(3)}/kWh, serial hint ${bill.meterSerial || "check image"}) against Image 2 (photo of the physical electric meter). Return STRICT JSON ONLY with keys: meterType (string), meterSerialOnBill (string|null), meterSerialOnDevice (string|null), serialMatch (boolean|null), billedReadingKwh (number|null), actualMeterReadingKwh (number|null — return null if blurry/unreadable, NEVER guess), readingBasis ('estimated'|'actual'|'unknown'; Hebrew 'הערכה'='estimated', 'קריאה'='actual'), meterDisplayBbox ([ymin,xmin,ymax,xmax] 0..1000 or null), explanation (1-2 clear sentences).`
              : `Read the kWh meter display and serial plaque in this physical electric meter photo and compare it against a utility statement claiming ${bill.kwhUsed} kWh billed usage (billed reading ${bill.billedReadingKwh || 48620} kWh, serial ${bill.meterSerial || "unknown"}). Return STRICT JSON ONLY with keys: meterType (string), meterSerialOnBill (string|null), meterSerialOnDevice (string|null), serialMatch (boolean|null), billedReadingKwh (number|null), actualMeterReadingKwh (number|null — return null if unreadable), readingBasis ('estimated'|'actual'|'unknown'), meterDisplayBbox ([ymin,xmin,ymax,xmax] 0..1000 or null), explanation (1-2 clear sentences).`,
          },
        ];

        if (imageBase64) {
          userContent.push({
            type: "image_url",
            image_url: { url: `data:${imageMime};base64,${imageBase64}` },
          });
        }
        userContent.push({
          type: "image_url",
          image_url: { url: `data:${meterMime};base64,${meterBase64}` },
        });

        const meterRes = await client.chat.completions.create({
          model: "nvidia/Nemotron-3.5-Super-VL",
          temperature: 0.0,
          max_tokens: 550,
          messages: [
            {
              role: "system",
              content:
                "You are an expert utility meter inspector. Read digital/analog electricity meters and serial plaques accurately. If the reading digits are not clearly legible, return actualMeterReadingKwh: null. Output STRICT JSON ONLY.",
            },
            { role: "user", content: userContent },
          ],
        });

        addUsage(
          tokenUsage,
          meterRes.usage,
          SUPER_VL_IN_USD_PER_M,
          SUPER_VL_OUT_USD_PER_M
        );

        const parsedMeter = parseJsonObject(
          meterRes.choices[0]?.message?.content || ""
        );
        if (parsedMeter) {
          const rawActual = parsedMeter.actualMeterReadingKwh;
          const actualVal =
            rawActual === null || rawActual === undefined || rawActual === ""
              ? 0
              : toSafeNumber(rawActual, 0);
          const billedVal =
            toSafeNumber(parsedMeter.billedReadingKwh, 0) ||
            bill.billedReadingKwh ||
            0;

          const meterSerialOnBill = parsedMeter.meterSerialOnBill
            ? String(parsedMeter.meterSerialOnBill)
            : bill.meterSerial || null;
          const meterSerialOnDevice = parsedMeter.meterSerialOnDevice
            ? String(parsedMeter.meterSerialOnDevice)
            : null;
          const serialMatch =
            typeof parsedMeter.serialMatch === "boolean"
              ? parsedMeter.serialMatch
              : null;
          const meterDisplayBbox =
            sanitizeBbox(parsedMeter.meterDisplayBbox) || null;
          const readingBasis =
            parsedMeter.readingBasis === "estimated" ||
            parsedMeter.readingBasis === "actual"
              ? parsedMeter.readingBasis
              : bill.readingBasis || "unknown";

          if (!Number.isFinite(actualVal) || actualVal <= 0) {
            meterCrossCheck = {
              performed: true,
              meterType: String(
                parsedMeter.meterType || "Physical Electric Meter"
              ),
              billedReadingKwh: billedVal,
              actualMeterReadingKwh: 0,
              discrepancyKwh: 0,
              estimatedOverchargeAmount: 0,
              readingBasis,
              status: "unreadable",
              meterSerialOnBill,
              meterSerialOnDevice,
              serialMatch,
              meterDisplayBbox,
              explanation: String(
                parsedMeter.explanation ||
                  "Could not clearly read the kWh digits from the meter photo. Please retake a closer, well-lit photo facing the LCD/dial display straight on."
              ),
            };
            pushStep({
              id: "meter_crosscheck",
              label: "Multi-Image Meter Cross-Check",
              status: "fallback",
              durationMs: Date.now() - meterStart,
              detail: "Meter digits unreadable; asked user to retake photo",
              model: "nvidia/Nemotron-3.5-Super-VL",
            });
          } else {
            const discrepancyKwh = Math.round(billedVal - actualVal);
            const estimatedOverchargeAmount =
              discrepancyKwh > 0
                ? Number((discrepancyKwh * bill.ratePerKwh).toFixed(2))
                : 0;
            const status: MeterCrossCheck["status"] =
              discrepancyKwh > 15
                ? "overbilled"
                : discrepancyKwh < -15
                ? "underbilled"
                : "verified";

            meterCrossCheck = {
              performed: true,
              meterType: String(
                parsedMeter.meterType || "Digital Electric Meter"
              ),
              billedReadingKwh: billedVal,
              actualMeterReadingKwh: actualVal,
              discrepancyKwh,
              estimatedOverchargeAmount,
              readingBasis,
              status,
              meterSerialOnBill,
              meterSerialOnDevice,
              serialMatch,
              meterDisplayBbox,
              explanation: String(
                parsedMeter.explanation ||
                  "Cross-verified physical meter display against billed meter reading."
              ),
            };

            pushStep({
              id: "meter_crosscheck",
              label: "Multi-Image Meter Cross-Check",
              status: "completed",
              durationMs: Date.now() - meterStart,
              detail:
                status === "overbilled"
                  ? `Caught ${discrepancyKwh} kWh estimated overbill (${currency}${estimatedOverchargeAmount.toFixed(2)})`
                  : `Meter reading verified (${actualVal} kWh)`,
              model: "nvidia/Nemotron-3.5-Super-VL",
            });
          }
        }
      } catch (err) {
        const status =
          typeof err === "object" && err !== null && "status" in err
            ? Number((err as { status?: unknown }).status)
            : undefined;
        const rawMsg =
          err instanceof Error ? err.message : "Unknown meter vision error";
        const safeMsg = rawMsg.replace(/Bearer\s+\S+/gi, "[redacted]").slice(0, 120);
        const reason = status ? `HTTP ${status}: ${safeMsg}` : safeMsg;
        pushStep({
          id: "meter_crosscheck",
          label: "Multi-Image Meter Cross-Check",
          status: "fallback",
          durationMs: Date.now() - meterStart,
          detail: `Meter vision check failed (${reason}); skipped discrepancy adjustment`,
          model: "nvidia/Nemotron-3.5-Super-VL",
        });
      }
    } else {
      // Demo preview matched directly to the active bill & SVG meter overlay
      const simulatedBilled = bill.billedReadingKwh ?? 48620;
      const simulatedActual = bill.demoMeterActualKwh ?? 48478;
      const discrepancyKwh = simulatedBilled - simulatedActual;
      const estimatedOverchargeAmount =
        discrepancyKwh > 0
          ? Number((discrepancyKwh * bill.ratePerKwh).toFixed(2))
          : 0;
      const status: MeterCrossCheck["status"] =
        discrepancyKwh > 15
          ? "overbilled"
          : discrepancyKwh < -15
          ? "underbilled"
          : "verified";

      meterCrossCheck = {
        performed: true,
        meterType:
          bill.id === "iec-hebrew-estimated"
            ? "IEC Digital Smart Meter (Demo Preview)"
            : "Digital Smart Meter (Demo Preview)",
        billedReadingKwh: simulatedBilled,
        actualMeterReadingKwh: simulatedActual,
        discrepancyKwh,
        estimatedOverchargeAmount,
        readingBasis: bill.readingBasis || "estimated",
        status,
        meterSerialOnBill: bill.meterSerial || "DEMO-448912",
        meterSerialOnDevice: bill.meterSerial || "DEMO-448912",
        serialMatch: true,
        meterDisplayBbox: meterBase64
          ? null
          : bill.demoMeterDisplayBbox || [270, 200, 550, 800],
        explanation:
          status === "overbilled"
            ? `Demo preview: Utility billed an ${
                bill.readingBasis === "estimated" ? "estimated (הערכה)" : "listed"
              } reading of ${simulatedBilled.toLocaleString()} kWh vs. physical meter reading ${simulatedActual.toLocaleString()} kWh (${discrepancyKwh} kWh overbilled ≈ ${currency}${estimatedOverchargeAmount.toFixed(2)}). Add NEBIUS_API_KEY in Vercel and Redeploy to read your real meter photo live.`
            : `Demo preview: Physical meter reading (${simulatedActual.toLocaleString()} kWh) matches billed statement (${simulatedBilled.toLocaleString()} kWh) within normal tolerance.`,
      };
      pushStep({
        id: "meter_crosscheck",
        label: "Multi-Image Meter Cross-Check",
        status: "skipped",
        durationMs: Date.now() - meterStart,
        detail:
          status === "overbilled"
            ? `Demo preview (${discrepancyKwh} kWh estimated overbill simulated)`
            : "Demo preview (meter reading verified)",
      });
    }
  } else {
    pushStep({
      id: "meter_crosscheck",
      label: "Multi-Image Meter Cross-Check",
      status: "skipped",
      durationMs: 0,
      detail: "No physical meter photo attached for this audit",
    });
  }

  // Stage 2: Live Utility Rate Grounding (Tavily) — RUNS BEFORE ML SCORING so live rates refine savings!
  const isHebrew =
    currency === "₪" || detectedLanguage.toLowerCase().includes("hebrew");

  let tavilySources: string[] = [
    `Benchmark rate: ${currency}${bill.regionalAvgRate.toFixed(2)}/kWh`,
    `Comparable plan: ${bill.recommendedPlanName} at ${currency}${bill.recommendedRate.toFixed(3)}/kWh`,
  ];
  let tavilyItems: TavilySourceItem[] | undefined;
  let liveMarketBenchmark: LiveMarketBenchmark | undefined;
  let tavilyContextSnippets: string[] = [];

  emit?.({
    type: "step_start",
    id: "tavily",
    label: "Live Utility Rate Grounding",
  });
  const tavilyStart = Date.now();
  if (!hasTavily) {
    pushStep({
      id: "tavily",
      label: "Live Utility Rate Grounding",
      status: "skipped",
      durationMs: 0,
      detail: "Using regional benchmark rates (awaiting TAVILY_API_KEY)",
    });
  } else {
    try {
      const searchQuery = isHebrew
        ? `תעריפי חשמל ספקים פרטיים ישראל הנחה חברת החשמל אלקטרה פזגז`
        : `best fixed residential electricity rates per kWh ${bill.provider} ${currency}`;
      const tavilyRes = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: searchQuery,
          max_results: 4,
        }),
      });
      if (tavilyRes.ok) {
        const data = await tavilyRes.json();
        if (Array.isArray(data.results) && data.results.length > 0) {
          const extracted = extractLiveMarketBenchmark({
            results: data.results,
            query: searchQuery,
            currency,
            currentRate: bill.ratePerKwh,
            isHebrew,
          });
          tavilyItems = extracted.tavilyItems;
          tavilySources =
            extracted.tavilySources.length > 0
              ? extracted.tavilySources
              : tavilySources;
          tavilyContextSnippets = extracted.tavilySnippets;
          liveMarketBenchmark = extracted.liveMarketBenchmark;

          // Apply conservative live rate strictly when lower than current rate
          if (
            liveMarketBenchmark.extractedRate !== undefined &&
            liveMarketBenchmark.extractedRate > 0 &&
            liveMarketBenchmark.extractedRate < bill.ratePerKwh
          ) {
            bill = {
              ...bill,
              recommendedRate: liveMarketBenchmark.extractedRate,
            };
            liveMarketBenchmark.appliedToSavings = true;
          }

          pushStep({
            id: "tavily",
            label: "Live Utility Rate Grounding",
            status: "completed",
            durationMs: Date.now() - tavilyStart,
            detail: liveMarketBenchmark.appliedToSavings
              ? `Grounded ${tavilySources.length} live sources • Applied ${currency}${liveMarketBenchmark.extractedRate?.toFixed(3)}/kWh rate`
              : `Grounded ${tavilySources.length} live tariff sources into summary & dispute`,
            model: "Tavily Search API",
          });
        } else {
          pushStep({
            id: "tavily",
            label: "Live Utility Rate Grounding",
            status: "fallback",
            durationMs: Date.now() - tavilyStart,
            detail: "Used benchmark rates (no live hits)",
            model: "Tavily Search API",
          });
        }
      } else {
        pushStep({
          id: "tavily",
          label: "Live Utility Rate Grounding",
          status: "fallback",
          durationMs: Date.now() - tavilyStart,
          detail: "Used benchmark rates (search request error)",
          model: "Tavily Search API",
        });
      }
    } catch {
      pushStep({
        id: "tavily",
        label: "Live Utility Rate Grounding",
        status: "fallback",
        durationMs: Date.now() - tavilyStart,
        detail: "Timed out after 4.5s; kept regional benchmarks",
        model: "Tavily Search API",
      });
    }
  }

  // Stage 3: Multi-Bill Drift Detection, 4-Check Math Verification & Trained ML Scoring
  emit?.({
    type: "step_start",
    id: "verify_ml",
    label: "Math Verification & Trained ML Scoring",
  });
  const verifyStart = Date.now();
  const driftAlert = detectMultiBillDrift(bill, currency, priorCandidates);
  const verification = verifyBillMath(
    bill,
    currency,
    wasRepaired,
    meterCrossCheck
      ? {
          performed: meterCrossCheck.performed,
          status: meterCrossCheck.status,
          serialMatch: meterCrossCheck.serialMatch,
          meterSerialOnBill: meterCrossCheck.meterSerialOnBill,
          meterSerialOnDevice: meterCrossCheck.meterSerialOnDevice,
          discrepancyKwh: meterCrossCheck.discrepancyKwh,
        }
      : undefined
  );
  const ml = await runTrainedMLAnalysis(bill);

  pushStep({
    id: "verify_ml",
    label: "Math Verification & Trained ML Scoring",
    status: wasRepaired ? "repaired" : "completed",
    durationMs: Date.now() - verifyStart,
    detail: `Math ${verification.status} (${verification.checks.length} checks) • Anomaly ${ml.anomalyScore}/100 (rate ${ml.mlDiagnostics.rateDeviationPct >= 0 ? "+" : ""}${ml.mlDiagnostics.rateDeviationPct}% vs baseline)`,
    model: ml.mlDiagnostics.method,
  });

  // Stage 4: Accessible Summary & Grounded Dispute Draft (Nemotron Lightning)
  emit?.({
    type: "step_start",
    id: "draft",
    label: "Plain-English Summary & Dispute Draft",
  });
  const meterSummaryAddon =
    meterCrossCheck?.status === "overbilled"
      ? ` In addition, cross-checking your physical electric meter caught a ${meterCrossCheck.discrepancyKwh} kWh estimated-reading overcharge (~${currency}${meterCrossCheck.estimatedOverchargeAmount.toFixed(2)}), which you can formally dispute for an immediate billing adjustment.`
      : meterCrossCheck?.status === "unreadable"
      ? " Note: Your physical meter photo was too blurry to verify—try retaking it in brighter light facing the digits straight on."
      : "";

  const liveAddon = liveMarketBenchmark?.appliedToSavings
    ? ` Live market research found competing offers around ${currency}${liveMarketBenchmark.extractedRate?.toFixed(3)}/kWh.`
    : "";

  const driftAddon = driftAlert ? ` ${driftAlert.message}` : "";

  let plainEnglishSummary = `Your ${bill.period} bill from ${bill.provider} totals ${currency}${bill.totalAmount.toFixed(2)} (${detectedLanguage}). Our anomaly model scored it ${ml.anomalyScore}/100 (${ml.anomalyLabel} risk) based on your ${currency}${bill.ratePerKwh.toFixed(2)}/kWh rate and ${currency}${ml.disputableTotal.toFixed(2)} in flagged optional or surcharge fees.${meterSummaryAddon}${liveAddon}${driftAddon}`;

  const draftEmailInput = {
    bill,
    currency,
    meterCrossCheck,
    liveBenchmarkNote: liveMarketBenchmark?.appliedToSavings
      ? liveMarketBenchmark.benchmarkNote
      : undefined,
  };

  let disputeEmail = buildDisputeEmail(draftEmailInput, [], "en");
  let hebrewDisputeEmail: string | undefined =
    isHebrew || preferredLang === "he"
      ? buildDisputeEmail(draftEmailInput, [], "he")
      : undefined;

  const draftStart = Date.now();
  if (!client) {
    pushStep({
      id: "draft",
      label: "Plain-English Summary & Dispute Draft",
      status: "skipped",
      durationMs: 0,
      detail:
        isHebrew || preferredLang === "he"
          ? "Generated bilingual EN/HE deterministic draft (Demo Mode)"
          : "Generated deterministic draft (Demo Mode)",
    });
  } else {
    try {
      const wantHebrew = isHebrew || preferredLang === "he";
      const completion = await client.chat.completions.create({
        model: "nvidia/Nemotron-3_5-Lightning",
        temperature: 0.3,
        max_tokens: wantHebrew ? 1100 : 750,
        messages: [
          {
            role: "system",
            content: `You are WattWise, an accessible electricity bill auditor. Use currency symbol '${currency}'. Return valid JSON ONLY with keys:
- 'summary': 3 short plain-English sentences, zero jargon, citing live competing options from liveSources if provided
- 'email': polite, firm dispute/meter-correction email in English (if meterCrossCheck shows overbilled, lead with the exact physical vs billed meter reading & serial discrepancy; reference liveSources when helpful)${wantHebrew ? "\n- 'hebrewEmail': polite, firm Israeli consumer dispute email in natural Hebrew covering the same points (mentioning הערכה vs קריאה בפועל if overbilled)" : ""}`,
          },
          {
            role: "user",
            content: JSON.stringify({
              provider: bill.provider,
              detectedLanguage,
              period: bill.period,
              kwhUsed: bill.kwhUsed,
              totalAmount: bill.totalAmount,
              ratePerKwh: bill.ratePerKwh,
              anomalyScore: ml.anomalyScore,
              disputableTotal: ml.disputableTotal,
              annualSavings: ml.annualSavings,
              flaggedItems: bill.lineItems.filter((i) => i.disputable),
              recommendedPlan: bill.recommendedPlanName,
              recommendedRate: bill.recommendedRate,
              meterCrossCheck,
              driftAlert,
              liveMarketBenchmark,
              liveSources: tavilyContextSnippets,
            }),
          },
        ],
      });

      addUsage(
        tokenUsage,
        completion.usage,
        LIGHTNING_IN_USD_PER_M,
        LIGHTNING_OUT_USD_PER_M
      );

      const parsed = parseJsonObject(
        completion.choices[0]?.message?.content || ""
      );
      if (parsed?.summary) plainEnglishSummary = String(parsed.summary);
      if (parsed?.email) disputeEmail = String(parsed.email);
      if (wantHebrew && parsed?.hebrewEmail) {
        hebrewDisputeEmail = String(parsed.hebrewEmail);
      }

      pushStep({
        id: "draft",
        label: "Plain-English Summary & Dispute Draft",
        status: "completed",
        durationMs: Date.now() - draftStart,
        detail: wantHebrew
          ? "Generated summary + bilingual EN/HE dispute emails"
          : "Generated accessible summary + tailored dispute email",
        model: "nvidia/Nemotron-3_5-Lightning",
      });
    } catch {
      pushStep({
        id: "draft",
        label: "Plain-English Summary & Dispute Draft",
        status: "fallback",
        durationMs: Date.now() - draftStart,
        detail: "Used deterministic fallback draft",
        model: "nvidia/Nemotron-3_5-Lightning",
      });
    }
  }

  const actionChecklist = [
    ...(meterCrossCheck?.status === "overbilled"
      ? [
          `Submit your meter photo to dispute ${meterCrossCheck.discrepancyKwh} kWh of estimated overbilling (${currency}${meterCrossCheck.estimatedOverchargeAmount.toFixed(2)})`,
        ]
      : []),
    ...(driftAlert && driftAlert.direction === "up"
      ? [
          `Challenge your ${driftAlert.rateChangePct >= 0 ? "+" : ""}${driftAlert.rateChangePct}% rate jump vs. ${driftAlert.previousPeriod}`,
        ]
      : []),
    `Dispute or review ${currency}${ml.disputableTotal.toFixed(2)} in flagged charges`,
    `Compare ${currency}${bill.ratePerKwh.toFixed(3)}/kWh against ${bill.recommendedPlanName} (${currency}${bill.recommendedRate.toFixed(3)}/kWh)`,
    "Send the drafted email and keep a written ticket confirmation",
  ];

  const hasTokenUsage =
    tokenUsage.promptTokens > 0 || tokenUsage.completionTokens > 0;

  return {
    mode: hasNebius ? "live" : "demo",
    currency,
    detectedLanguage,
    modelsUsed: hasNebius
      ? [
          meterCrossCheck?.performed
            ? "nvidia/Nemotron-3.5-Super-VL (multi-image bill + meter cross-check)"
            : "nvidia/Nemotron-3.5-Super-VL (+ verified auto-repair loop)",
          ml.mlDiagnostics.method,
          "nvidia/Nemotron-3_5-Lightning",
        ]
      : [
          "Demo Mode (ready for NEBIUS_API_KEY)",
          "Deterministic 4-Point Verification Engine",
          ml.mlDiagnostics.method,
        ],
    bill,
    verification,
    anomalyScore: ml.anomalyScore,
    anomalyLabel: ml.anomalyLabel,
    disputableTotal: ml.disputableTotal,
    monthlySavings: ml.monthlySavings,
    annualSavings: ml.annualSavings,
    forecast: ml.forecast,
    plainEnglishSummary,
    disputeEmail,
    ...(hebrewDisputeEmail ? { hebrewDisputeEmail } : {}),
    actionChecklist,
    tavilySources,
    ...(tavilyItems ? { tavilyItems } : {}),
    ...(liveMarketBenchmark ? { liveMarketBenchmark } : {}),
    pipelineTrace,
    mlDiagnostics: ml.mlDiagnostics,
    meterCrossCheck,
    ...(repairDiff ? { repairDiff } : {}),
    ...(hasTokenUsage
      ? {
          tokenUsage: {
            ...tokenUsage,
            estimatedCostUsd: Number(tokenUsage.estimatedCostUsd.toFixed(6)),
          },
        }
      : {}),
    ...(driftAlert ? { driftAlert } : {}),
    totalDurationMs: Date.now() - totalStart,
    note,
  };
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return NextResponse.json(
        {
          error:
            "Rate limit reached (12 audits/min per IP) to protect API credits. Please wait a moment.",
        },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const body = (await req.json()) as AnalyzeRequestBody;
    const wantsStream =
      body.stream === true ||
      Boolean(req.headers.get("accept")?.includes("application/x-ndjson"));

    if (wantsStream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const send = (evt: StreamEvent) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(evt)}\n`));
          };
          try {
            const result = await executeAnalysisPipeline(body, send);
            send({ type: "result", data: result });
          } catch (err) {
            console.error(err);
            send({ type: "error", error: "Analysis failed" });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }

    const result = await executeAnalysisPipeline(body);
    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}