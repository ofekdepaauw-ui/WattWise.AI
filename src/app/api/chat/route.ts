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
  "tariff", "rate", "rates", "plan", "plans", "provider", "utility", "utilities",
  "supplier", "fee", "fees", "charge", "charges", "surcharge", "rider", "riders",
  "tax", "taxes", "dispute", "email", "letter", "save", "saving", "savings", "cost",
  "costs", "overpay", "overpaying", "expensive", "cheaper", "switch", "switching",
  "solar", "green", "peak", "off-peak", "tou", "time-of-use", "ac", "air conditioner",
  "heater", "heating", "boiler", "laundry", "dishwasher", "fridge", "appliance",
  "appliances", "standby", "co2", "carbon", "anomaly", "score", "forecast",
  "simulator", "what-if", "wattwise", "site", "app", "nebius", "nemotron", "tavily",
  "ml", "upload", "hebrew", "israel", "iec", "electra", "pazgas", "line item",
  "monthly", "annual", "yearly", "credit", "refund", "cancel", "bundle", "audit",
  "report", "advice", "advices", "tip", "tips", "follow up", "followup", "next step",
  "steps", "recommend", "recommendation", "summary", "reduce", "lower", "cut",
  "checklist", "action", "result", "results",
  "חשמל", "חשבון", "תעריף", "קוט", "ספק", "חיסכון", "יקר", "מונה", "מזגן", "דוד", "עמלה", "דוח", "עצה", "טיפ",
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

export async function POST(req: Request) {
  try {
    const { question, context } = await req.json();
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
        answer: `Hey! I've got your ${provider} audit open right here. What would you like to check—your flagged fees, rate comparison, or easiest ways to save?`,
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
          max_tokens: 320,
          messages: [
            {
              role: "system",
              content: `You are WattWise Assistant, a warm, sharp, human-sounding electricity bill consultant strictly limited to electricity bills, energy tariffs, utility savings, home appliances, and this audit report.
- Respond naturally and warmly (not robotic).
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

    let answer = `Looking at your ${provider} report (${sym}${context?.totalAmount}), your anomaly score is ${score}/100 with ${sym}${disputable} in flagged fees. Switching to ${context?.recommendedPlan || "a lower fixed tariff"} and removing those add-ons saves roughly ${sym}${savings}/year. Want me to walk through a specific charge?`;

    if (q.includes("advice") || q.includes("tip") || q.includes("follow") || q.includes("report") || q.includes("next step") || q.includes("recommend") || q.includes("עצה") || q.includes("טיפ")) {
      answer = `Three smart follow-ups for your ${provider} report: (1) Send the dispute email from the "Dispute & Sources" tab and request a written ticket number, (2) compare your ${sym}${context?.ratePerKwh}/kWh rate against two rival suppliers before renewing, and (3) upload next month's bill so the Rate-Creep tracker confirms those ${sym}${disputable} fees are actually gone.`;
    } else if (q.includes("kwh") || q.includes("קוט")) {
      answer = `A kWh (kilowatt-hour) is 1,000 watts used for 1 hour—roughly running an AC for an hour or one laundry wash cycle. Your bill shows ${context?.kwhUsed} kWh at ${sym}${context?.ratePerKwh}/kWh.`;
    } else if (q.includes("anomaly") || q.includes("score") || q.includes("ml")) {
      answer = `Your ML Anomaly Score (${score}/100) comes from our Isolation Forest model comparing your rate and extra fees against normal residential benchmarks. Anything above 70 flags a strong overcharge risk.`;
    } else if (q.includes("peak") || q.includes("tou") || q.includes("time-of-use") || q.includes("ac") || q.includes("boiler") || q.includes("laundry") || q.includes("מזגן")) {
      answer = `Peak hours (late afternoon and evening) carry the highest rates on Time-of-Use plans. Shifting laundry, dishwashers, water boilers, or EV charging to late night—and nudging AC by 1–2°C—typically cuts 10–25% off your bill.`;
    } else if (q.includes("why") || q.includes("high") || q.includes("expensive") || q.includes("יקר")) {
      answer = `Your ${provider} bill is high because your ${sym}${context?.ratePerKwh}/kWh rate sits above comparable fixed plans, plus ${sym}${disputable} in optional riders/fees were flagged. Pop into the "Flagged Fees" tab to see each exact charge.`;
    } else if (q.includes("email") || q.includes("dispute") || q.includes("say") || q.includes("provider") || q.includes("cancel") || q.includes("refund")) {
      answer = `Keep it polite and firm: ask ${provider} in writing to remove all optional riders (${sym}${disputable}) and quote their lowest fixed-rate plan with no exit fee. You can copy or open our ready-made email directly in the "Dispute & Sources" tab.`;
    } else if (q.includes("wattwise") || q.includes("site") || q.includes("app") || q.includes("nebius") || q.includes("nemotron")) {
      answer = `WattWise reads your bill using NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory, scores anomalies & 12-month spend with our ML engine, verifies live rates with Tavily, and drafts your dispute email for free.`;
    }

    return NextResponse.json({ answer, mode: "demo" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}