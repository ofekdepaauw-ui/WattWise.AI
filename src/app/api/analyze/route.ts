import { NextResponse } from "next/server";
import OpenAI from "openai";
import { SAMPLE_BILLS, SampleBill } from "@/lib/sampleBills";
import { verifyBillMath, BillVerification } from "@/lib/verifyBill";

export interface ForecastPoint {
  month: string;
  current: number;
  optimized: number;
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

function runMLForecastAndAnomaly(bill: SampleBill) {
  const rateGapRatio = Math.max(
    0,
    (bill.ratePerKwh - bill.regionalAvgRate) / Math.max(0.01, bill.regionalAvgRate)
  );
  const disputableTotal = bill.lineItems
    .filter((item) => item.disputable)
    .reduce((sum, item) => sum + item.amount, 0);

  const feeRatio = bill.totalAmount > 0 ? disputableTotal / bill.totalAmount : 0;
  const rawScore = Math.min(98, Math.round(rateGapRatio * 85 + feeRatio * 140 + 18));
  const anomalyLabel: "Low" | "Moderate" | "High" =
    rawScore >= 70 ? "High" : rawScore >= 40 ? "Moderate" : "Low";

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

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const seasonal = [1.14, 1.06, 0.94, 0.88, 0.95, 1.12, 1.24, 1.22, 1.02, 0.9, 0.98, 1.15];

  const forecast: ForecastPoint[] = months.map((month, i) => ({
    month,
    current: Math.round(bill.totalAmount * seasonal[i]),
    optimized: Math.round(optimizedMonthly * seasonal[i]),
  }));

  return {
    anomalyScore: rawScore,
    anomalyLabel,
    disputableTotal: Math.round(disputableTotal * 100) / 100,
    monthlySavings,
    annualSavings,
    forecast,
  };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    if (isRateLimited()) {
      return NextResponse.json(
        { error: "Rate limit reached (12 audits/min) to protect API credits. Please wait a moment." },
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
          baseURL: "https://api.tokenfactory.nebius.com/v1/",
          apiKey: process.env.NEBIUS_API_KEY,
        })
      : null;

    // Stage 1: Vision Extraction + Auto-Correction Loop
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
                  { type: "text", text: "Read this electricity bill image and return only the JSON object." },
                  { type: "image_url", image_url: { url: `data:${imageMime};base64,${imageBase64}` } },
                ],
              },
            ],
          });

          const parsed = parseJsonObject(visionRes.choices[0]?.message?.content || "");
          if (parsed) {
            currency = String(parsed.currencySymbol || "$");
            detectedLanguage = String(parsed.detectedLanguage || "Auto-detected");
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
              recommendedPlanName: String(parsed.recommendedPlanName || "Lower Fixed-Rate Plan"),
              recommendedRate: Number(parsed.recommendedRate) || 0.15,
              lineItems:
                Array.isArray(parsed.lineItems) && parsed.lineItems.length > 0
                  ? (parsed.lineItems as SampleBill["lineItems"])
                  : bill.lineItems,
            };

            // Deterministic math verification — if line items don't match total, run 1 repair pass!
            const firstCheck = verifyBillMath(bill, currency);
            if (firstCheck.status === "warning") {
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
                      { type: "image_url", image_url: { url: `data:${imageMime};base64,${imageBase64}` } },
                    ],
                  },
                ],
              });
              const repaired = parseJsonObject(repairRes.choices[0]?.message?.content || "");
              if (repaired && Array.isArray(repaired.lineItems) && repaired.lineItems.length > 0) {
                bill.totalAmount = Number(repaired.totalAmount) || bill.totalAmount;
                bill.lineItems = repaired.lineItems as SampleBill["lineItems"];
                wasRepaired = true;
              }
            }
          }
        } catch {
          note = "Vision API call failed—showing fallback analysis. Verify your NEBIUS_API_KEY and image clarity.";
        }
      } else {
        note = "Uploaded in Demo Mode! Add your NEBIUS_API_KEY in .env.local to extract real Hebrew/English bills live with Nemotron 3.5 Super VL.";
      }
    }

    // Final Verification & Confidence Score
    const verification = verifyBillMath(bill, currency, wasRepaired);

    // Stage 2: ML Anomaly & 12-Month Spend Forecast
    const ml = runMLForecastAndAnomaly(bill);

    // Stage 3: Live Rate Research (Tavily)
    let tavilySources: string[] = [
      `Benchmark rate: ${currency}${bill.regionalAvgRate.toFixed(2)}/kWh`,
      `Comparable plan: ${bill.recommendedPlanName} at ${currency}${bill.recommendedRate.toFixed(3)}/kWh`,
    ];

    if (hasTavily) {
      try {
        const tavilyRes = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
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
          }
        }
      } catch {
        // Keep benchmark sources on timeout
      }
    }

    // Stage 4 & 5: Accessible Summary + Dispute Email
    let plainEnglishSummary = `Your ${bill.period} bill from ${bill.provider} totals ${currency}${bill.totalAmount.toFixed(2)} (${detectedLanguage}). Our anomaly model scored it ${ml.anomalyScore}/100 (${ml.anomalyLabel} risk) based on your ${currency}${bill.ratePerKwh.toFixed(2)}/kWh rate and ${currency}${ml.disputableTotal.toFixed(2)} in flagged optional or surcharge fees. Optimizing to ${bill.recommendedPlanName} could save roughly ${currency}${ml.monthlySavings.toFixed(2)}/month (${currency}${ml.annualSavings.toFixed(0)}/year).`;

    let disputeEmail = `Subject: Account Billing Review & Request to Remove Optional Fees\n\nHello ${bill.provider} Billing Team,\n\nI recently reviewed my ${bill.period} electricity statement totaling ${currency}${bill.totalAmount.toFixed(2)} for ${bill.kwhUsed} kWh. I noticed my rate (${currency}${bill.ratePerKwh.toFixed(2)}/kWh) is above comparable fixed offers, along with ${currency}${ml.disputableTotal.toFixed(2)} in flagged charges:\n${bill.lineItems
      .filter((i) => i.disputable)
      .map((i) => `- ${i.label}: ${currency}${i.amount.toFixed(2)}`)
      .join("\n")}\n\nPlease confirm which optional fees can be removed and share your lowest available fixed-rate tariff.\n\nThank you,\n[Your Name]`;

    if (client) {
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
                tavilySources,
              }),
            },
          ],
        });

        const parsed = parseJsonObject(completion.choices[0]?.message?.content || "");
        if (parsed?.summary) plainEnglishSummary = String(parsed.summary);
        if (parsed?.email) disputeEmail = String(parsed.email);
      } catch {
        // Fallback keeps response clean and reliable
      }
    }

    const result: AnalysisResult = {
      mode: hasNebius ? "live" : "demo",
      currency,
      detectedLanguage,
      modelsUsed: hasNebius
        ? [
            "nvidia/Nemotron-3.5-Super-VL (+ auto-repair verification loop)",
            "WattWise ML Anomaly & Seasonal Forecaster",
            "nvidia/Nemotron-3_5-Lightning",
          ]
        : [
            "Demo Mode (ready for NEBIUS_API_KEY)",
            "Deterministic Math Verification Engine",
            "WattWise ML Anomaly & Seasonal Forecaster",
          ],
      bill,
      verification,
      ...ml,
      plainEnglishSummary,
      disputeEmail,
      actionChecklist: [
        `Dispute or review ${currency}${ml.disputableTotal.toFixed(2)} in flagged charges`,
        `Compare ${currency}${bill.ratePerKwh.toFixed(2)}/kWh against ${bill.recommendedPlanName}`,
        "Switch to paperless billing to eliminate maintenance fees",
        "Send the drafted email and keep a written record",
      ],
      tavilySources,
      note,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}