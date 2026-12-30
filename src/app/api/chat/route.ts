import { NextResponse } from "next/server";
import OpenAI from "openai";

const OFF_TOPIC_MESSAGE =
  "I'm WattWise Assistant—I can only help with electricity bills, energy tariffs, utility savings, home appliances, or questions about your audit report. Ask me anything about your bill!";

const OFF_TOPIC_BLOCKLIST = [
  "poem", "joke", "story", "lyrics", "song", "movie", "recipe", "cook",
  "football", "soccer", "nba", "fifa", "game", "gta", "minecraft", "rocket league",
  "homework", "essay", "girlfriend", "boyfriend", "weather", "crypto", "bitcoin",
  "president", "politics", "capital of", "who won", "write python", "write javascript",
  "write code", "hack", "translate this",
];

const DOMAIN_KEYWORDS = [
  "bill", "electric", "electricity", "power", "energy", "kwh", "kw", "watt", "meter",
  "serial", "estimated", "actual", "drift", "vat", "tariff", "rate", "rates", "plan", "plans",
  "provider", "utility", "utilities", "supplier", "fee", "fees", "charge", "charges",
  "surcharge", "rider", "riders", "tax", "taxes", "dispute", "email", "letter", "save",
  "saving", "savings", "cost", "costs", "overpay", "overpaying", "expensive", "cheaper",
  "switch", "switching", "solar", "green", "peak", "off-peak", "tou", "time-of-use",
  "ac", "air conditioner", "heater", "heating", "boiler", "laundry", "dishwasher",
  "fridge", "appliance", "appliances", "standby", "co2", "carbon", "anomaly", "score",
  "forecast", "simulator", "what-if", "wattwise", "site", "app", "nebius", "nemotron",
  "tavily", "ml", "upload", "hebrew", "israel", "iec", "electra", "pazgas", "line item",
  "monthly", "annual", "yearly", "credit", "refund", "cancel", "bundle", "audit",
  "report", "advice", "advices", "tip", "tips", "follow up", "followup", "next step",
  "steps", "recommend", "recommendation", "summary", "reduce", "lower", "cut",
  "checklist", "action", "result", "results", "reading", "overbill", "overcharge",
  "חשמל", "חשבון", "תעריף", "קוט", "ספק", "חיסכון", "יקר", "מונה", "מזגן", "דוד",
  "עמלה", "דוח", "עצה", "טיפ", "הערכה", "קריאה", 'מע"מ', "מעמ",
];

const THANKS_WORDS = ["thank", "thanks", "thx", "appreciate", "תודה"];
const GREETING_WORDS = ["hi", "hello", "hey", "sup", "good morning", "good evening", "שלום", "היי"];
const ACK_WORDS = ["ok", "okay", "got it", "great", "awesome", "nice", "cool", "perfect", "sounds good", "סבבה", "מעולה"];
const BYE_WORDS = ["bye", "goodbye", "see ya", "later", "ביי"];

function matchesShortPhrase(text: string, words: string[]): boolean {
  const clean = text.toLowerCase().replace(/[^a-zא-ת0-9\s]/g, "").trim();
  if (clean.length > 40) return false;
  return words.some((w) => clean === w || clean.startsWith(`${w} `) || clean.endsWith(` ${w}`));
}

function isOnTopic(text: string): boolean {
  const q = text.toLowerCase();
  if (OFF_TOPIC_BLOCKLIST.some((bad) => q.includes(bad))) return false;
  return DOMAIN_KEYWORDS.some((kw) => q.includes(kw));
}

interface ChatContext {
  provider?: string;
  currency?: string;
  totalAmount?: number;
  kwhUsed?: number;
  ratePerKwh?: number;
  anomalyScore?: number;
  disputableTotal?: number;
  annualSavings?: number;
  recommendedPlan?: string;
  lineItems?: Array<{ label: string; amount: number; category: string; disputable?: boolean }>;
  meterCrossCheck?: {
    status?: string;
    discrepancyKwh?: number;
    estimatedOverchargeAmount?: number;
    billedReadingKwh?: number;
    actualMeterReadingKwh?: number;
    meterSerialOnBill?: string | null;
    readingBasis?: string;
  };
  tavilySources?: string[];
  driftAlert?: { message?: string };
}

export async function POST(req: Request) {
  try {
    const { question, context } = (await req.json()) as {
      question?: string;
      context?: ChatContext;
    };
    if (!question || typeof question !== "string") {
      return NextResponse.json({ error: "Missing question" }, { status: 400 });
    }

    const sym = context?.currency || "$";
    const provider = context?.provider || "your provider";

    // Friendly human conversational replies (0 API credits used!)
    if (matchesShortPhrase(question, THANKS_WORDS)) {
      return NextResponse.json({
        answer: `Happy to help! If you spot anything else confusing on your ${provider} bill—or want help sending the dispute email—just ask anytime.`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, GREETING_WORDS)) {
      return NextResponse.json({
        answer: `Hey! I've got your ${provider} audit open right here. What would you like to check—your flagged fees, meter reading, rate comparison, or easiest ways to save?`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, ACK_WORDS)) {
      return NextResponse.json({
        answer: `Sounds good! Let me know if you want me to break down any charge, tariff option, or next step from your report.`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, BYE_WORDS)) {
      return NextResponse.json({
        answer: `Take care—and good luck lowering that ${provider} bill! Come back anytime you upload a new statement.`,
        mode: "social",
      });
    }

    // Strict topic guardrail for actual questions
    if (!isOnTopic(question)) {
      return NextResponse.json({ answer: OFF_TOPIC_MESSAGE, mode: "guardrail" });
    }

    const hasNebius = Boolean(
      process.env.NEBIUS_API_KEY &&
        !process.env.NEBIUS_API_KEY.includes("your_nebius_key")
    );

    if (hasNebius) {
      try {
        const client = new OpenAI({
          baseURL: "https://api.tokenfactory.nebius.com/v1/",
          apiKey: process.env.NEBIUS_API_KEY,
        });

        const completion = await client.chat.completions.create({
          model: "nvidia/Nemotron-3_5-Lightning",
          temperature: 0.4,
          max_tokens: 350,
          messages: [
            {
              role: "system",
              content: `You are WattWise Assistant, a warm, sharp, human-sounding electricity bill consultant strictly limited to electricity bills, energy tariffs, meter readings, utility savings, home appliances, and this audit report.
- Respond naturally and warmly (not robotic).
- Use the exact lineItems, meterCrossCheck, driftAlert, and tavilySources from context when answering.
- If asked anything unrelated to energy, bills, or WattWise, reply ONLY with: "${OFF_TOPIC_MESSAGE}"
- Otherwise answer clearly in 2–4 practical sentences grounded in the bill context below. Match the user's language (English or Hebrew).`,
            },
            {
              role: "user",
              content: `Audited Bill Context: ${JSON.stringify(context)}\n\nUser Question: ${question}`,
            },
          ],
        });

        const answer = completion.choices[0]?.message?.content?.trim();
        if (answer) {
          return NextResponse.json({ answer, mode: "live" });
        }
      } catch {
        // Fall through to grounded local assistant
      }
    }

    // Grounded Demo Mode assistant
    const q = question.toLowerCase();
    const savings = context?.annualSavings ?? 0;
    const disputable = context?.disputableTotal ?? 0;
    const score = context?.anomalyScore ?? 0;
    const flaggedItems = (context?.lineItems || []).filter((i) => i.disputable);
    const meter = context?.meterCrossCheck;

    let answer = `Looking at your ${provider} report (${sym}${context?.totalAmount}), your anomaly score is ${score}/100 with ${sym}${disputable} in flagged fees. Switching to ${context?.recommendedPlan || "a lower fixed tariff"} and removing those add-ons saves roughly ${sym}${savings}/year. Want me to walk through a specific charge?`;

    if (
      (q.includes("meter") || q.includes("reading") || q.includes("serial") || q.includes("estimated") || q.includes("מונה") || q.includes("הערכה") || q.includes("קריאה")) &&
      meter
    ) {
      if (meter.status === "overbilled") {
        answer = `Your meter cross-check caught a ${meter.discrepancyKwh} kWh gap (~${sym}${meter.estimatedOverchargeAmount?.toFixed(2)}): the bill shows ${meter.billedReadingKwh?.toLocaleString()} kWh (${meter.readingBasis}) while the physical meter reads ${meter.actualMeterReadingKwh?.toLocaleString()} kWh${meter.meterSerialOnBill ? ` (Serial #${meter.meterSerialOnBill})` : ""}. Send the drafted correction email in "Dispute & Sources" with your meter photo attached.`;
      } else if (meter.status === "unreadable") {
        answer = `The meter photo was too blurry to read reliably. Try taking a brighter, close-up shot straight facing the LCD digits and meter serial plaque, then re-run the audit.`;
      } else {
        answer = `Your physical meter reading (${meter.actualMeterReadingKwh?.toLocaleString()} kWh) aligns with the billed reading (${meter.billedReadingKwh?.toLocaleString()} kWh).`;
      }
    } else if (
      (q.includes("fee") || q.includes("charge") || q.includes("line") || q.includes("dispute") || q.includes("flagged") || q.includes("עמלה")) &&
      flaggedItems.length > 0
    ) {
      const list = flaggedItems
        .map((i) => `${i.label} (${sym}${Number(i.amount).toFixed(2)})`)
        .join(", ");
      answer = `I flagged ${flaggedItems.length} disputable item${flaggedItems.length > 1 ? "s" : ""} totaling ${sym}${disputable}: ${list}. You can uncheck any item in the "Flagged Fees" tab to update your dispute email live.`;
    } else if (q.includes("advice") || q.includes("tip") || q.includes("follow") || q.includes("report") || q.includes("next step") || q.includes("recommend") || q.includes("עצה") || q.includes("טיפ")) {
      answer = `Three smart follow-ups for your ${provider} report: (1) Send the dispute email from the "Dispute & Sources" tab and request a written ticket number, (2) compare your ${sym}${context?.ratePerKwh}/kWh rate against two rival suppliers before renewing, and (3) upload next month's bill so Cross-Bill Drift Detection confirms those ${sym}${disputable} fees are actually gone.`;
    } else if (q.includes("kwh") || q.includes("קוט")) {
      answer = `A kWh (kilowatt-hour) is 1,000 watts used for 1 hour—roughly running an AC for an hour or one laundry wash cycle. Your bill shows ${context?.kwhUsed} kWh at ${sym}${context?.ratePerKwh}/kWh.`;
    } else if (q.includes("anomaly") || q.includes("score") || q.includes("ml")) {
      answer = `Your ML Anomaly Score (${score}/100) comes from our Isolation Forest model evaluating rate ratio vs. regional baseline, fee share, and usage z-score. Anything above 70 flags a strong overcharge risk.`;
    } else if (q.includes("peak") || q.includes("tou") || q.includes("time-of-use") || q.includes("ac") || q.includes("boiler") || q.includes("laundry") || q.includes("מזגן")) {
      answer = `Peak hours (late afternoon and evening) carry the highest rates on Time-of-Use plans. Shifting laundry, dishwashers, water boilers, or EV charging to late night—and nudging AC by 1–2°C—typically cuts 10–25% off your bill.`;
    } else if (q.includes("why") || q.includes("high") || q.includes("expensive") || q.includes("יקר")) {
      answer = `Your ${provider} bill is high because your ${sym}${context?.ratePerKwh}/kWh rate sits above comparable fixed plans, plus ${sym}${disputable} in optional riders/fees were flagged${meter?.status === "overbilled" ? ` and your meter check caught a ${meter.discrepancyKwh} kWh estimated overbill` : ""}. Pop into the "Flagged Fees" tab to see each exact charge.`;
    } else if (q.includes("email") || q.includes("say") || q.includes("provider") || q.includes("cancel") || q.includes("refund")) {
      answer = `Keep it polite and firm: ask ${provider} in writing to remove all optional riders (${sym}${disputable}) and quote their lowest fixed-rate plan with no exit fee. You can copy or open our ready-made email directly in the "Dispute & Sources" tab.`;
    } else if (q.includes("wattwise") || q.includes("site") || q.includes("app") || q.includes("nebius") || q.includes("nemotron")) {
      answer = `WattWise reads your bill and physical meter photo using NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory, scores anomalies & 12-month spend with our GradientBoostingRegressor + IsolationForest service, verifies live rates with Tavily, and drafts bilingual dispute emails for free.`;
    }

    return NextResponse.json({ answer, mode: "demo" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}