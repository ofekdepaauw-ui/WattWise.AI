import { NextResponse } from "next/server";
import OpenAI from "openai";

const OFF_TOPIC_MESSAGE_EN =
  "I'm WattWise Assistant—I can only help with electricity bills, energy tariffs, meter readings, utility savings, home appliances, or questions about your audit report. Ask me anything about your bill!";
const OFF_TOPIC_MESSAGE_HE =
  "אני עוזר WattWise — אני יכול לסייע רק בנושאי חשבונות חשמל, תעריפים, קריאת מונה, חיסכון באנרגיה, מכשירי חשמל ביתיים והדוח שלך. שאלו אותי כל דבר על החשבון!";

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
  "verify", "math", "gap", "explain", "source", "sources", "market",
  "חשמל", "חשבון", "תעריף", "תעריפים", "קוט", "ספק", "חיסכון", "יקר", "מונה", "מזגן", "דוד",
  "עמלה", "עמלות", "חיוב", "חיובים", "דוח", "עצה", "טיפ", "הערכה", "קריאה", 'מע"מ', "מעמ",
  "פער", "ערעור", "מייל", "מכתב", "צעד", "צעדים", "שיא", "שפל", "שוק", "הוזלה", "סביר",
];

const THANKS_WORDS = ["thank", "thanks", "thx", "appreciate", "תודה"];
const GREETING_WORDS = ["hi", "hello", "hey", "sup", "good morning", "good evening", "שלום", "היי"];
const ACK_WORDS = ["ok", "okay", "got it", "great", "awesome", "nice", "cool", "perfect", "sounds good", "סבבה", "מעולה"];
const BYE_WORDS = ["bye", "goodbye", "see ya", "later", "ביי"];

// Per-serverless-instance sliding-window limiter (20 req/min per IP, 100 global cap)
const WINDOW_MS = 60_000;
const IP_LIMIT = 20;
const GLOBAL_LIMIT = 100;
const ipHits = new Map<string, number[]>();
let globalHits: number[] = [];

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < WINDOW_MS);
  if (globalHits.length >= GLOBAL_LIMIT) return true;

  const recent = (ipHits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= IP_LIMIT) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  globalHits.push(now);
  return false;
}

function hasHebrew(text: string): boolean {
  return /[\u0590-\u05FF]/.test(text);
}

function matchesShortPhrase(text: string, words: string[]): boolean {
  const clean = text.toLowerCase().replace(/[^a-z\u0590-\u05FF0-9\s]/g, "").trim();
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
  verification?: {
    status?: string;
    confidenceScore?: number;
    deltaAmount?: number;
  };
  liveMarketBenchmark?: {
    extractedRate?: number;
    extractedDiscountPct?: number;
    benchmarkNote?: string;
    sourceCount?: number;
  };
  tavilySources?: string[];
  driftAlert?: { message?: string };
}

export async function POST(req: Request) {
  try {
    if (isRateLimited(getClientIp(req))) {
      return NextResponse.json(
        { error: "Rate limit reached (20 messages/min per IP). Please pause briefly." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const { question, context } = (await req.json()) as {
      question?: string;
      context?: ChatContext;
    };
    if (!question || typeof question !== "string") {
      return NextResponse.json({ error: "Missing question" }, { status: 400 });
    }

    const isHe = hasHebrew(question);
    const sym = context?.currency || "$";
    const provider = context?.provider || (isHe ? "הספק שלך" : "your provider");
    const offTopicMsg = isHe ? OFF_TOPIC_MESSAGE_HE : OFF_TOPIC_MESSAGE_EN;

    // Friendly human conversational replies (0 API credits used)
    if (matchesShortPhrase(question, THANKS_WORDS)) {
      return NextResponse.json({
        answer: isHe
          ? `בשמחה! אם יש עוד סעיף לא ברור בחשבון של ${provider} או צריך עזרה בשליחת המייל — אני כאן.`
          : `Happy to help! If you spot anything else confusing on your ${provider} bill—or want help sending the dispute email—just ask anytime.`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, GREETING_WORDS)) {
      return NextResponse.json({
        answer: isHe
          ? `שלום! הדוח של ${provider} פתוח מולי. על מה תרצו לעבור — החיובים המסומנים, קריאת המונה, השוואת תעריפים או צעדים לחיסכון?`
          : `Hey! I've got your ${provider} audit open right here. What would you like to check—your flagged fees, meter reading, live rates, or easiest ways to save?`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, ACK_WORDS)) {
      return NextResponse.json({
        answer: isHe
          ? "מעולה! תגידו אם תרצו שאפרק כל חיוב, חלופה תחרותית או צעד הבא מהדוח."
          : `Sounds good! Let me know if you want me to break down any charge, tariff option, or next step from your report.`,
        mode: "social",
      });
    }
    if (matchesShortPhrase(question, BYE_WORDS)) {
      return NextResponse.json({
        answer: isHe
          ? `בהצלחה בהוזלת החשבון מול ${provider}! מוזמנים לחזור כשיגיע החשבון הבא.`
          : `Take care—and good luck lowering that ${provider} bill! Come back anytime you upload a new statement.`,
        mode: "social",
      });
    }

    // Strict topic guardrail for actual questions
    if (!isOnTopic(question)) {
      return NextResponse.json({ answer: offTopicMsg, mode: "guardrail" });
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
- Use the exact lineItems, verification, meterCrossCheck, liveMarketBenchmark, driftAlert, and tavilySources from context when answering.
- If asked anything unrelated to energy, bills, or WattWise, reply ONLY with: "${offTopicMsg}"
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

    // Grounded Demo Mode assistant (Hebrew + English)
    const q = question.toLowerCase();
    const savings = Math.round(context?.annualSavings ?? 0);
    const disputable = Number(context?.disputableTotal ?? 0).toFixed(2);
    const score = context?.anomalyScore ?? 0;
    const flaggedItems = (context?.lineItems || []).filter((i) => i.disputable);
    const meter = context?.meterCrossCheck;
    const liveBench = context?.liveMarketBenchmark;

    if (isHe) {
      let answer = `לפי הדוח שלך עבור ${provider} (${sym}${context?.totalAmount}), ציון החריגה הוא ${score}/100 עם ${sym}${disputable} בחיובים אופציונליים. מעבר אל ${context?.recommendedPlan || "תעריף קבוע מוזל"} והסרת התוספות עשויים לחסוך כ-${sym}${savings} בשנה.`;

      if (
        (q.includes("מונה") || q.includes("הערכה") || q.includes("קריאה") || q.includes("פער")) &&
        meter
      ) {
        if (meter.status === "overbilled") {
          answer = `בדיקת המונה איתרה פער של ${meter.discrepancyKwh} קוט"ש (כ-${sym}${meter.estimatedOverchargeAmount?.toFixed(2)}): בחשבון מופיעה קריאה של ${meter.billedReadingKwh?.toLocaleString()} קוט"ש (${meter.readingBasis === "estimated" ? "הערכה" : meter.readingBasis}) בעוד שהמונה הפיזי מראה ${meter.actualMeterReadingKwh?.toLocaleString()} קוט"ש${meter.meterSerialOnBill ? ` (מס׳ ${meter.meterSerialOnBill})` : ""}. כדאי לשלוח את מכתב התיקון מלשונית "ערעור ומקורות" בצירוף צילום המונה.`;
        } else {
          answer = `הקריאה במונה הפיזי (${meter.actualMeterReadingKwh?.toLocaleString()} קוט"ש) תואמת לקריאה בחשבון (${meter.billedReadingKwh?.toLocaleString()} קוט"ש).`;
        }
      } else if (
        (q.includes("עמלה") || q.includes("עמלות") || q.includes("חיוב") || q.includes("ערעור")) &&
        flaggedItems.length > 0
      ) {
        const list = flaggedItems
          .map((i) => `${i.label} (${sym}${Number(i.amount).toFixed(2)})`)
          .join(", ");
        answer = `אותרו ${flaggedItems.length} חיובים לערעור בסך ${sym}${disputable}: ${list}. אפשר לבטל סימון של כל סעיף בלשונית "חיובים מסומנים" כדי לעדכן את המייל אוטומטית.`;
      } else if (q.includes("צעד") || q.includes("טיפ") || q.includes("עצה")) {
        answer = `שלושה צעדים מומלצים מול ${provider}: (1) שלחו את מכתב הערעור מלשונית "ערעור ומקורות" ובקשו מספר פנייה בכתב, (2) השוו את התעריף הנוכחי (${sym}${context?.ratePerKwh}/קוט"ש) מול הצעות ספקים פרטיים, ו-(3) העלו את החשבון הבא כדי לוודא שחיובי ${sym}${disputable} הוסרו.`;
      } else if (q.includes("מזגן") || q.includes("דוד") || q.includes("שיא") || q.includes("שפל")) {
        answer = `העלאת המזגן ב-1–2 מעלות והפעלת דוד, כביסה ומדיח בשעות לילה/שפל מוזילים לרוב 10%–25% מהצריכה השוטפת. אפשר לבדוק את ההשפעה המדויקת בסימולטור מה-אם.`;
      } else if (q.includes("שוק") || q.includes("תעריף") || q.includes("tavily")) {
        answer = liveBench?.benchmarkNote
          ? `מבדיקת Tavily חיה: ${liveBench.benchmarkNote}`
          : `כדי לבדוק תעריפים מתחרים בזמן אמת, השתמשו במפתח TAVILY_API_KEY בשרת; כרגע הדוח משווה מול ${context?.recommendedPlan || "תעריף ייחוס אזורי"}.`;
      }

      return NextResponse.json({ answer, mode: "demo" });
    }

    let answer = `Looking at your ${provider} report (${sym}${context?.totalAmount}), your anomaly score is ${score}/100 with ${sym}${disputable} in flagged fees. Switching to ${context?.recommendedPlan || "a lower fixed tariff"} and removing those add-ons saves roughly ${sym}${savings}/year. Want me to walk through a specific charge?`;

    if (
      (q.includes("meter") || q.includes("reading") || q.includes("serial") || q.includes("estimated") || q.includes("gap")) &&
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
      (q.includes("verify") || q.includes("math")) &&
      context?.verification
    ) {
      answer = `Your statement passed deterministic verification with status "${context.verification.status}" (${context.verification.confidenceScore}% confidence, rounding delta ${sym}${Math.abs(context.verification.deltaAmount ?? 0).toFixed(2)}).`;
    } else if (
      (q.includes("market") || q.includes("tavily") || q.includes("source")) &&
      liveBench
    ) {
      answer = `${liveBench.benchmarkNote} You can inspect all ${liveBench.sourceCount ?? 0} live source links inside the "Dispute & Sources" tab.`;
    } else if (
      (q.includes("fee") || q.includes("charge") || q.includes("line") || q.includes("dispute") || q.includes("flagged")) &&
      flaggedItems.length > 0
    ) {
      const list = flaggedItems
        .map((i) => `${i.label} (${sym}${Number(i.amount).toFixed(2)})`)
        .join(", ");
      answer = `I flagged ${flaggedItems.length} disputable item${flaggedItems.length > 1 ? "s" : ""} totaling ${sym}${disputable}: ${list}. You can uncheck any item in the "Flagged Fees" tab to update your dispute email live.`;
    } else if (q.includes("advice") || q.includes("tip") || q.includes("follow") || q.includes("report") || q.includes("next step") || q.includes("recommend")) {
      answer = `Three smart follow-ups for your ${provider} report: (1) Send the dispute email from the "Dispute & Sources" tab and request a written ticket number, (2) compare your ${sym}${context?.ratePerKwh}/kWh rate against two rival suppliers before renewing, and (3) upload next month's bill so Cross-Bill Drift Detection confirms those ${sym}${disputable} fees are actually gone.`;
    } else if (q.includes("kwh")) {
      answer = `A kWh (kilowatt-hour) is 1,000 watts used for 1 hour—roughly running an AC for an hour or one laundry wash cycle. Your bill shows ${context?.kwhUsed} kWh at ${sym}${context?.ratePerKwh}/kWh.`;
    } else if (q.includes("anomaly") || q.includes("score") || q.includes("ml")) {
      answer = `Your ML Anomaly Score (${score}/100) comes from our Isolation Forest model evaluating rate ratio vs. regional baseline, fee share, and usage z-score. Anything above 70 flags a strong overcharge risk.`;
    } else if (q.includes("peak") || q.includes("tou") || q.includes("time-of-use") || q.includes("ac") || q.includes("boiler") || q.includes("laundry")) {
      answer = `Peak hours (late afternoon and evening) carry the highest rates on Time-of-Use plans. Shifting laundry, dishwashers, water boilers, or EV charging to late night—and nudging AC by 1–2°C—typically cuts 10–25% off your bill.`;
    } else if (q.includes("why") || q.includes("high") || q.includes("expensive")) {
      answer = `Your ${provider} bill is high because your ${sym}${context?.ratePerKwh}/kWh rate sits above comparable fixed plans, plus ${sym}${disputable} in optional riders/fees were flagged${meter?.status === "overbilled" ? ` and your meter check caught a ${meter.discrepancyKwh} kWh estimated overbill` : ""}. Pop into the "Flagged Fees" tab to see each exact charge.`;
    } else if (q.includes("email") || q.includes("say") || q.includes("provider") || q.includes("cancel") || q.includes("refund")) {
      answer = `Keep it polite and firm: ask ${provider} in writing to remove all optional riders (${sym}${disputable}) and quote their lowest fixed-rate plan with no exit fee. You can copy, download, or open our ready-made email directly in the "Dispute & Sources" tab.`;
    } else if (q.includes("wattwise") || q.includes("site") || q.includes("app") || q.includes("nebius") || q.includes("nemotron")) {
      answer = `WattWise reads your bill and physical meter photo using NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory, checks live rates with Tavily before ML scoring, runs GradientBoostingRegressor + IsolationForest, and drafts bilingual dispute emails for free.`;
    }

    return NextResponse.json({ answer, mode: "demo" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}