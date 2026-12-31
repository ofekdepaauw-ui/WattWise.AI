import type { SampleBill } from "@/lib/sampleBills";

export interface EmailMeterContext {
  status: "overbilled" | "verified" | "underbilled" | "unreadable";
  meterType: string;
  billedReadingKwh: number;
  actualMeterReadingKwh: number;
  discrepancyKwh: number;
  estimatedOverchargeAmount: number;
  meterSerialOnBill?: string | null;
}

export interface EmailDraftInput {
  bill: SampleBill;
  currency: string;
  meterCrossCheck?: EmailMeterContext;
  liveBenchmarkNote?: string;
}

/**
 * Shared English & Hebrew dispute/meter-correction email builder used by both
 * server fallbacks and client-side fee checkbox toggling so claims never drift
 * or drop the meter overbilling paragraph when optional fees are unchecked.
 */
export function buildDisputeEmail(
  input: EmailDraftInput,
  excludedLabels: string[],
  lang: "en" | "he"
): string {
  const { bill, currency, meterCrossCheck, liveBenchmarkNote } = input;
  const sym = currency || "$";
  const activeItems = bill.lineItems.filter(
    (i) => i.disputable && !excludedLabels.includes(i.label)
  );
  const totalDisputed = activeItems.reduce((s, i) => s + i.amount, 0);
  const listBlock =
    activeItems.length > 0
      ? activeItems
          .map((i) => `- ${i.label}: ${sym}${i.amount.toFixed(2)}`)
          .join("\n")
      : "";

  const isOverbilled = meterCrossCheck?.status === "overbilled";
  const serialEn = meterCrossCheck?.meterSerialOnBill
    ? ` (Meter #${meterCrossCheck.meterSerialOnBill})`
    : "";
  const serialHe = meterCrossCheck?.meterSerialOnBill
    ? ` (מס׳ מונה: ${meterCrossCheck.meterSerialOnBill})`
    : "";

  if (lang === "he") {
    if (isOverbilled && meterCrossCheck) {
      return `נושא: בקשה דחופה לתיקון קריאת מונה וחשבון חשמל${serialHe}

שלום לצוות שירות הלקוחות של ${bill.provider},

אבקש לבצע תיקון לחשבון החשמל שלי לתקופת ${bill.period} על סך ${sym}${bill.totalAmount.toFixed(2)}.

בחשבון מופיעה קריאה מוערכת (הערכה) של ${meterCrossCheck.billedReadingKwh.toLocaleString()} קוט"ש, בעוד שצילום המונה הפיזי (${meterCrossCheck.meterType}) מראה קריאה בפועל של ${meterCrossCheck.actualMeterReadingKwh.toLocaleString()} קוט"ש — פער של ${meterCrossCheck.discrepancyKwh} קוט"ש (כ-${sym}${meterCrossCheck.estimatedOverchargeAmount.toFixed(2)} חיוב יתר).

${listBlock ? `בנוסף, אבקש לבדוק ולהסיר חיובים אופציונליים בסך ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\n` : ""}אודה להפקת חשבון מתוקן בהתאם לקריאת המונה בפועל ולאישור בכתב על התיקון.

בברכה,
[שמך המלא]`;
    }

    return `נושא: בקשה לבדיקת חיובים והצעת תעריף חשמל מוזל${serialHe}

שלום לצוות שירות הלקוחות של ${bill.provider},

לאחר בדיקת חשבון החשמל שלי לתקופת ${bill.period} על סך ${sym}${bill.totalAmount.toFixed(2)} עבור ${bill.kwhUsed} קוט"ש, אבקש לבחון את התעריף הנוכחי (${sym}${bill.ratePerKwh.toFixed(3)}/קוט"ש) לעומת חלופות מוזלות בשוק (כגון ${bill.recommendedPlanName} בכ-${sym}${bill.recommendedRate.toFixed(3)}/קוט"ש).

${listBlock ? `בנוסף, אבקש לבדוק ולהסיר את החיובים האופציונליים הבאים בסך ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\n` : ""}אשמח לקבל בכתב את ההצעה הטובה ביותר לתעריף קבוע ללא עמלות יציאה.

בברכה,
[שמך המלא]`;
  }

  const benchmarkAddon = liveBenchmarkNote ? ` (${liveBenchmarkNote})` : "";

  if (isOverbilled && meterCrossCheck) {
    return `Subject: Formal Meter Reading Correction & Billing Adjustment Request${serialEn}

Hello ${bill.provider} Billing Team,

I am writing to request an immediate correction to my ${bill.period} electricity statement totaling ${sym}${bill.totalAmount.toFixed(2)}.

My statement reflects a billed reading of ${meterCrossCheck.billedReadingKwh.toLocaleString()} kWh, whereas my physical ${meterCrossCheck.meterType} reads ${meterCrossCheck.actualMeterReadingKwh.toLocaleString()} kWh—an overstatement of ${meterCrossCheck.discrepancyKwh} kWh (approximately ${sym}${meterCrossCheck.estimatedOverchargeAmount.toFixed(2)} at ${sym}${bill.ratePerKwh.toFixed(3)}/kWh). I have a timestamped photo of my physical meter available to attach.

${listBlock ? `Additionally, please review these flagged optional charges totaling ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\n` : ""}Please issue a corrected invoice based on my actual meter reading and confirm the adjustment in writing.

Thank you,
[Your Name]`;
  }

  return `Subject: Account Billing Review & Request to Remove Optional Fees${serialEn}

Hello ${bill.provider} Billing Team,

I recently reviewed my ${bill.period} electricity statement totaling ${sym}${bill.totalAmount.toFixed(2)} for ${bill.kwhUsed} kWh. I noticed my rate (${sym}${bill.ratePerKwh.toFixed(3)}/kWh) sits above comparable fixed offers such as ${bill.recommendedPlanName} (${sym}${bill.recommendedRate.toFixed(3)}/kWh)${benchmarkAddon}.

${listBlock ? `Additionally, please confirm removal of these flagged optional charges totaling ${sym}${totalDisputed.toFixed(2)}:\n${listBlock}\n\n` : ""}Please confirm your lowest available fixed-rate tariff with no exit fee in writing.

Thank you,
[Your Name]`;
}

/**
 * Extracts a leading "Subject:" or "נושא:" line so mailto: links populate
 * the real email subject field without duplicating the header in the body.
 */
export function parseMailtoFields(
  emailText: string,
  fallbackSubject: string
): { subject: string; body: string } {
  const trimmed = emailText.trim();
  const match = trimmed.match(/^(?:Subject|נושא)\s*:\s*(.+?)(?:\r?\n\s*\r?\n|\r?\n)([\s\S]*)$/i);
  if (match) {
    return {
      subject: match[1].trim() || fallbackSubject,
      body: match[2].trim(),
    };
  }
  return { subject: fallbackSubject, body: trimmed };
}
