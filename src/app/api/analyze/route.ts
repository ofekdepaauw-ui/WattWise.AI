import { NextResponse } from "next/server";
import OpenAI from "openai";
import { SAMPLE_BILLS, SampleBill } from "@/lib/sampleBills";
import { verifyBillMath, BillVerification } from "@/lib/verifyBill";
import { scoreBillAnomaly, forecastNext12Months } from "@/lib/mlInference";

// Prevents Vercel from timing out at 10s when Nemotron Vision + Auto-Repair run
export const maxDuration = 60;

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
  actionChecklist: string[];
  tavilySources: string[];
  pipelineTrace: PipelineStep[];
  mlDiagnostics: {
    rateDeviationPct: number;
    usageZScore: number;
    method: string;
  };
  totalDurationMs: number;
  note?: string;
}

let requestLog: number[] = [];
function isRateLimited(): boolean {
  const now = Date.now();
  requestLog = requestLog.filter((t) => now - t < 60_000);
  if (requestLog.length >= 12) return true;
  requestLog.push(now);
  return false;
}

function runTrainedMLAnalysis(bill: SampleBill) {
  const disputableTotal = bill.lineItems
    .filter((item) => item.disputable)
    .reduce((sum, item) => sum + item.amount, 0);

  const anomaly = scoreBillAnomaly({
    usageKwh: bill.kwhUsed,
    totalAmount: bill.totalAmount,
    unitRate: bill.ratePerKwh,
    benchmarkRate: bill.regionalAvgRate,
  });

  // Incorporate disputable surcharge ratio on top of the trained rate/usage baseline
  const feeRatio = bill.totalAmount > 0 ? disputableTotal / bill.totalAmount : 0;
  const combinedScore = Math.min(
    99,
    Math.round(anomaly.score + feeRatio * 95)
  );
  const anomalyLabel: "Low" | "Moderate" | "High" =
    combinedScore >= 70 ? "High" : combinedScore >= 40 ? "Moderate" : "Low";

  const optimizedEnergyCost = bill.kwhUsed * bill.recommendedRate;
  const taxAndBase = bill.lineItems
    .filter((item) => item.category === "tax")
    .reduce((sum, item) => sum + item.amount, 0);
  const optimizedMonthly = Math.max(
    0,
    Math.round((optimizedEnergyCost + taxAndBase) * 100) / 100
  );
  const monthlySavings = Math.max(
    0,
    Math.round((bill.totalAmount - optimizedMonthly) * 100) / 100
  );
  const annualSavings = Math.round(monthlySavings * 12 * 100) / 100;

  // Use trained seasonal curve from mlInference.ts
  const effectiveCurrentRate =
    bill.kwhUsed > 0 ? bill.totalAmount / bill.kwhUsed : bill.ratePerKwh;
  const effectiveOptimizedRate =
    bill.kwhUsed > 0 ? optimizedMonthly / bill.kwhUsed : bill.recommendedRate;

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

export async function POST(req: Request) {
  const totalStart = Date.now();
  const pipelineTrace: PipelineStep[] = [];

  try {
    if (isRateLimited()) {
      return NextResponse.json(
        {
          error:
            "Rate limit reached (12 audits/min) to protect API credits. Please wait a moment.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const imageBase64: string | undefined = body.imageBase64;
    const imageMime: string = body.imageMime || "image/png";
    const fileName: string | undefined = body.fileName;

    let bill: SampleBill =
      SAMPLE_BILLS.find((b) => b.id === body.billId) || SAMPLE_BILLS[0];
    let currency = "$";
    let detectedLanguage = "English";
    let note: string | undefined;
    let wasRepaired = false;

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
          baseURL: "[https://api.tokenfactory.nebius.com/v1/](https://api.tokenfactory.nebius.com/v1/)",
          apiKey: process.env.NEBIUS_API_KEY,
        })
      : null;

    // Stage 1: Vision Extraction + Auto-Correction Loop
    const visionStart = Date.now();
    if (imageBase64) {
      if (client) {
        try {
          const extractPrompt =
            "You are an expert multilingual utility bill reader (including Hebrew RTL bills from Israel Electric / חברת החשמל and private suppliers, plus US/EU bills). Extract the bill into STRICT JSON ONLY with keys: detectedLanguage (string), currencySymbol (e.g. '₪', '$', '€', '£'), provider (English string), period (string), kwhUsed (number), totalAmount (number), ratePerKwh (number), regionalAvgRate (number), recommendedRate (number), recommendedPlanName (string), lineItems (array of { label: string (translated to English), amount: number, category: 'energy'|'delivery'|'surcharge'|'tax', disputable: boolean, note: string }). Never fabricate personal IDs.";

          const visionRes = await client.chat.completions.create({
            model: "nvidia/Nemotron-3.5-Super-VL",
            temperature: 0.1,
            max_tokens: 900,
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

          const parsed = parseJsonObject(
            visionRes.choices[0]?.message?.content || ""
          );
          if (parsed) {
            currency = String(parsed.currencySymbol || "$");
            detectedLanguage = String(
              parsed.detectedLanguage || "Auto-detected"
            );
            bill = {
              id: "uploaded-bill",
              title: fileName || "Uploaded Electricity Bill",
              subtitle: `${detectedLanguage} • Extracted by Nemotron 3.5 Super VL`,
              provider: String(parsed.provider || "Utility Provider"),
              period: String(parsed.period || "Latest Billing Cycle"),
              kwhUsed: Number(parsed.kwhUsed) || 600,
              ratePerKwh: Number(parsed.ratePerKwh) || 0.2,
              regionalAvgRate: Number(parsed.regionalAvgRate) || 0.16,
              totalAmount: Number(parsed.totalAmount) || 120,
              recommendedPlanName: String(
                parsed.recommendedPlanName || "Lower Fixed-Rate Plan"
              ),
              recommendedRate: Number(parsed.recommendedRate) || 0.15,
              lineItems:
                Array.isArray(parsed.lineItems) && parsed.lineItems.length > 0
                  ? (parsed.lineItems as SampleBill["lineItems"])
                  : bill.lineItems,
            };

            pipelineTrace.push({
              id: "vision",
              label: "Multimodal Bill Extraction",
              status: "completed",
              durationMs: Date.now() - visionStart,
              detail: `Extracted ${bill.lineItems.length} line items (${detectedLanguage}, ${currency})`,
              model: "nvidia/Nemotron-3.5-Super-VL",
            });

            // Deterministic math verification — if line items don't match total, run 1 repair pass
            const firstCheck = verifyBillMath(bill, currency);
            if (firstCheck.status === "warning") {
              const repairStart = Date.now();
              const repairRes = await client.chat.completions.create({
                model: "nvidia/Nemotron-3.5-Super-VL",
                temperature: 0.0,
                max_tokens: 900,
                messages: [
                  { role: "system", content: extractPrompt },
                  {
                    role: "user",
                    content: [
                      {
                        type: "text",
                        text: `Your previous extraction summed to ${currency}${firstCheck.lineItemsSum.toFixed(2)}, which did not match the bill total ${currency}${bill.totalAmount.toFixed(2)} (delta ${currency}${firstCheck.deltaAmount.toFixed(2)}). Re-read the image carefully to fix any missed taxes, riders, or rounding and return STRICT JSON ONLY.`,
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
              const repaired = parseJsonObject(
                repairRes.choices[0]?.message?.content || ""
              );
              if (
                repaired &&
                Array.isArray(repaired.lineItems) &&
                repaired.lineItems.length > 0
              ) {
                bill.totalAmount =
                  Number(repaired.totalAmount) || bill.totalAmount;
                bill.lineItems = repaired.lineItems as SampleBill["lineItems"];
                wasRepaired = true;
              }
              pipelineTrace.push({
                id: "repair",
                label: "Vision Math Auto-Repair",
                status: wasRepaired ? "repaired" : "fallback",
                durationMs: Date.now() - repairStart,
                detail: wasRepaired
                  ? `Caught ${currency}${firstCheck.deltaAmount.toFixed(2)} mismatch and re-extracted line items`
                  : "Attempted repair pass on line-item mismatch",
                model: "nvidia/Nemotron-3.5-Super-VL",
              });
            }
          } else {
            pipelineTrace.push({
              id: "vision",
              label: "Multimodal Bill Extraction",
              status: "fallback",
              durationMs: Date.now() - visionStart,
              detail: "Model returned non-JSON output; using fallback bill structure",
              model: "nvidia/Nemotron-3.5-Super-VL",
            });
          }
        } catch {
          note =
            "Vision API call failed—showing fallback analysis. Verify your NEBIUS_API_KEY and image clarity.";
          pipelineTrace.push({
            id: "vision",
            label: "Multimodal Bill Extraction",
            status: "fallback",
            durationMs: Date.now() - visionStart,
            detail: "Vision request failed; switched to fallback analysis",
            model: "nvidia/Nemotron-3.5-Super-VL",
          });
        }
      } else {
        note =
          "Uploaded in Demo Mode! Add your NEBIUS_API_KEY in .env.local to extract real Hebrew/English bills live with Nemotron 3.5 Super VL.";
        pipelineTrace.push({
          id: "vision",
          label: "Multimodal Bill Extraction",
          status: "skipped",
          durationMs: Date.now() - visionStart,
          detail: "Demo Mode active (awaiting NEBIUS_API_KEY)",
        });
      }
    } else {
      pipelineTrace.push({
        id: "vision",
        label: "Sample Bill Loaded",
        status: "completed",
        durationMs: Date.now() - visionStart,
        detail: `Loaded "${bill.title}" (${bill.lineItems.length} line items)`,
      });
    }

    // Stage 2: Deterministic Math Verification + Trained ML Scoring
    const verifyStart = Date.now();
    const verification = verifyBillMath(bill, currency, wasRepaired);
    const ml = runTrainedMLAnalysis(bill);

    pipelineTrace.push({
      id: "verify_ml",
      label: "Math Verification & Trained ML Scoring",
      status: wasRepaired ? "repaired" : "completed",
      durationMs: Date.now() - verifyStart,
      detail: `Math ${verification.status} • Anomaly ${ml.anomalyScore}/100 (rate ${ml.mlDiagnostics.rateDeviationPct >= 0 ? "+" : ""}${ml.mlDiagnostics.rateDeviationPct}% vs baseline)`,
      model: ml.mlDiagnostics.method,
    });

    // Stage 3 & 4 IN PARALLEL: Live Rate Research (Tavily) + Accessible Summary/Dispute (Nemotron Lightning)
    let tavilySources: string[] = [
      `Benchmark rate: ${currency}${bill.regionalAvgRate.toFixed(2)}/kWh`,
      `Comparable plan: ${bill.recommendedPlanName} at ${currency}${bill.recommendedRate.toFixed(3)}/kWh`,
    ];

    let plainEnglishSummary = `Your ${bill.period} bill from ${bill.provider} totals ${currency}${bill.totalAmount.toFixed(2)} (${detectedLanguage}). Our anomaly model scored it ${ml.anomalyScore}/100 (${ml.anomalyLabel} risk) based on your ${currency}${bill.ratePerKwh.toFixed(2)}/kWh rate and ${currency}${ml.disputableTotal.toFixed(2)} in flagged optional or surcharge fees. Optimizing to ${bill.recommendedPlanName} could save roughly ${currency}${ml.monthlySavings.toFixed(2)}/month (${currency}${ml.annualSavings.toFixed(0)}/year).`;

    let disputeEmail = `Subject: Account Billing Review & Request to Remove Optional Fees\n\nHello ${bill.provider} Billing Team,\n\nI recently reviewed my ${bill.period} electricity statement totaling ${currency}${bill.totalAmount.toFixed(2)} for ${bill.kwhUsed} kWh. I noticed my rate (${currency}${bill.ratePerKwh.toFixed(2)}/kWh) is above comparable fixed offers, along with ${currency}${ml.disputableTotal.toFixed(2)} in flagged charges:\n${bill.lineItems
      .filter((i) => i.disputable)
      .map((i) => `- ${i.label}: ${currency}${i.amount.toFixed(2)}`)
      .join("\n")}\n\nPlease confirm which optional fees can be removed and share your lowest available fixed-rate tariff.\n\nThank you,\n[Your Name]`;

    const tavilyStart = Date.now();
    const tavilyTask = (async () => {
      if (!hasTavily) {
        pipelineTrace.push({
          id: "tavily",
          label: "Live Utility Rate Grounding",
          status: "skipped",
          durationMs: 0,
          detail: "Using regional benchmark rates",
        });
        return;
      }
      try {
        const tavilyRes = await fetch("[https://api.tavily.com/search](https://api.tavily.com/search)", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: `best fixed residential electricity rates ${bill.provider}`,
            max_results: 3,
          }),
        });
        if (tavilyRes.ok) {
          const data = await tavilyRes.json();
          if (Array.isArray(data.results) && data.results.length > 0) {
            tavilySources = data.results.map(
              (r: { title: string; url: string }) => `${r.title} (${r.url})`
            );
            pipelineTrace.push({
              id: "tavily",
              label: "Live Utility Rate Grounding",
              status: "completed",
              durationMs: Date.now() - tavilyStart,
              detail: `Retrieved ${tavilySources.length} live tariff sources`,
              model: "Tavily Search API",
            });
            return;
          }
        }
        pipelineTrace.push({
          id: "tavily",
          label: "Live Utility Rate Grounding",
          status: "fallback",
          durationMs: Date.now() - tavilyStart,
          detail: "Used benchmark rates (no live hits)",
          model: "Tavily Search API",
        });
      } catch {
        pipelineTrace.push({
          id: "tavily",
          label: "Live Utility Rate Grounding",
          status: "fallback",
          durationMs: Date.now() - tavilyStart,
          detail: "Timed out after 8s; kept regional benchmarks",
          model: "Tavily Search API",
        });
      }
    })();

    const draftStart = Date.now();
    const draftTask = (async () => {
      if (!client) {
        pipelineTrace.push({
          id: "draft",
          label: "Plain-English Summary & Dispute Draft",
          status: "skipped",
          durationMs: 0,
          detail: "Generated deterministic draft (Demo Mode)",
        });
        return;
      }
      try {
        const completion = await client.chat.completions.create({
          model: "nvidia/Nemotron-3_5-Lightning",
          temperature: 0.3,
          max_tokens: 650,
          messages: [
            {
              role: "system",
              content: `You are WattWise, an accessible electricity bill auditor. Use currency symbol '${currency}'. Return valid JSON ONLY with keys 'summary' (3 short plain-English sentences, zero jargon) and 'email' (polite, firm dispute/plan-review email in English).`,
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
              }),
            },
          ],
        });

        const parsed = parseJsonObject(
          completion.choices[0]?.message?.content || ""
        );
        if (parsed?.summary) plainEnglishSummary = String(parsed.summary);
        if (parsed?.email) disputeEmail = String(parsed.email);

        pipelineTrace.push({
          id: "draft",
          label: "Plain-English Summary & Dispute Draft",
          status: "completed",
          durationMs: Date.now() - draftStart,
          detail: "Generated accessible summary + tailored dispute email",
          model: "nvidia/Nemotron-3_5-Lightning",
        });
      } catch {
        pipelineTrace.push({
          id: "draft",
          label: "Plain-English Summary & Dispute Draft",
          status: "fallback",
          durationMs: Date.now() - draftStart,
          detail: "Used deterministic fallback draft",
          model: "nvidia/Nemotron-3_5-Lightning",
        });
      }
    })();

    await Promise.allSettled([tavilyTask, draftTask]);

    const result: AnalysisResult = {
      mode: hasNebius ? "live" : "demo",
      currency,
      detectedLanguage,
      modelsUsed: hasNebius
        ? [
            "nvidia/Nemotron-3.5-Super-VL (+ auto-repair verification loop)",
            ml.mlDiagnostics.method,
            "nvidia/Nemotron-3_5-Lightning",
          ]
        : [
            "Demo Mode (ready for NEBIUS_API_KEY)",
            "Deterministic Math Verification Engine",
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
      actionChecklist: [
        `Dispute or review ${currency}${ml.disputableTotal.toFixed(2)} in flagged charges`,
        `Compare ${currency}${bill.ratePerKwh.toFixed(2)}/kWh against ${bill.recommendedPlanName}`,
        "Switch to paperless billing to eliminate maintenance fees",
        "Send the drafted email and keep a written record",
      ],
      tavilySources,
      pipelineTrace,
      mlDiagnostics: ml.mlDiagnostics,
      totalDurationMs: Date.now() - totalStart,
      note,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}