import type { BillLineItem, SampleBill } from "@/lib/sampleBills";

export interface VerificationCheck {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  detail: string;
}

export interface BillVerification {
  status: "verified" | "warning" | "repaired";
  confidenceScore: number; // 0-100
  lineItemsSum: number;
  deltaAmount: number;
  checks: VerificationCheck[];
}

export interface MeterVerificationSummary {
  performed: boolean;
  status: "overbilled" | "verified" | "underbilled" | "unreadable";
  serialMatch?: boolean | null;
  meterSerialOnBill?: string | null;
  meterSerialOnDevice?: string | null;
  discrepancyKwh: number;
}

const VALID_CATEGORIES = new Set(["energy", "delivery", "surcharge", "tax"]);

/**
 * Safely coerces strings containing currency symbols, commas, or spaces
 * (e.g. "$42.50", "₪1,240.80") into finite numbers.
 */
export function toSafeNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : fallback;
  }
  if (typeof val === "string") {
    const cleaned = val
      .replace(/[₪$€£,\s]/g, "")
      .replace(/[^\d.-]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

/**
 * Validates a normalized [ymin, xmin, ymax, xmax] bounding box in 0..1000.
 */
export function sanitizeBbox(
  raw: unknown
): [number, number, number, number] | undefined {
  if (!Array.isArray(raw) || raw.length !== 4) return undefined;
  const nums = raw.map((v) => toSafeNumber(v, -1));
  if (nums.some((n) => n < 0 || n > 1000)) return undefined;
  const [ymin, xmin, ymax, xmax] = nums;
  if (ymax <= ymin || xmax <= xmin) return undefined;
  return [
    Math.round(ymin),
    Math.round(xmin),
    Math.round(ymax),
    Math.round(xmax),
  ];
}

/**
 * Sanitizes model-extracted line items so missing/string amounts never crash the UI.
 */
export function sanitizeLineItems(raw: unknown): BillLineItem[] {
  if (!Array.isArray(raw)) return [];
  const items: BillLineItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const label = String(obj.label || "").trim();
    if (!label) continue;
    const amount = Math.round(toSafeNumber(obj.amount, 0) * 100) / 100;
    const catStr = String(obj.category || "surcharge").toLowerCase();
    const category = (
      VALID_CATEGORIES.has(catStr) ? catStr : "surcharge"
    ) as BillLineItem["category"];
    const bbox = sanitizeBbox(obj.bbox);
    items.push({
      label,
      amount,
      category,
      disputable: Boolean(obj.disputable),
      note: obj.note ? String(obj.note) : undefined,
      ...(bbox ? { bbox } : {}),
    });
  }
  return items;
}

export function verifyBillMath(
  bill: SampleBill,
  currency: string,
  wasRepaired = false,
  meterCheck?: MeterVerificationSummary
): BillVerification {
  const lineItemsSum =
    Math.round(
      bill.lineItems.reduce((sum, item) => sum + toSafeNumber(item.amount, 0), 0) * 100
    ) / 100;

  const deltaAmount = Math.round((lineItemsSum - bill.totalAmount) * 100) / 100;
  const absDelta = Math.abs(deltaAmount);
  const tolerance = Math.max(0.5, bill.totalAmount * 0.02); // ±2% or 0.50 rounding tolerance

  const sumMatches = absDelta <= tolerance;

  const expectedEnergy = Math.round(bill.kwhUsed * bill.ratePerKwh * 100) / 100;
  const energyItems = bill.lineItems
    .filter((i) => i.category === "energy")
    .reduce((sum, i) => sum + toSafeNumber(i.amount, 0), 0);
  const energyDelta = Math.abs(energyItems - expectedEnergy);
  const energyMatches =
    bill.kwhUsed > 0 && energyDelta <= Math.max(2.0, expectedEnergy * 0.12);

  const positiveValues =
    bill.totalAmount > 0 &&
    bill.kwhUsed > 0 &&
    bill.lineItems.every((i) => toSafeNumber(i.amount, -1) >= 0);

  const checks: VerificationCheck[] = [
    {
      name: "Line-Item Sum vs. Total",
      passed: sumMatches,
      expected: `${currency}${bill.totalAmount.toFixed(2)}`,
      actual: `${currency}${lineItemsSum.toFixed(2)}`,
      detail: sumMatches
        ? `Exact reconciliation within ${currency}${absDelta.toFixed(2)}`
        : `Discrepancy of ${currency}${absDelta.toFixed(2)} detected`,
    },
    {
      name: "Usage × Unit Rate Check",
      passed: energyMatches,
      expected: `${currency}${expectedEnergy.toFixed(2)}`,
      actual: `${currency}${energyItems.toFixed(2)}`,
      detail: energyMatches
        ? `${bill.kwhUsed} kWh × ${currency}${bill.ratePerKwh.toFixed(3)} aligns with energy line items`
        : "Differs by >12% (possible tiered, ex-VAT, or peak/off-peak split)",
    },
    {
      name: "Sanity & Non-Negative Fields",
      passed: positiveValues,
      expected: "All > 0",
      actual: positiveValues ? "Valid" : "Invalid value found",
      detail: positiveValues
        ? "Total bill, kWh, and line items are numerically valid"
        : "One or more fields need manual review",
    },
  ];

  if (meterCheck?.performed) {
    const serialNote =
      meterCheck.serialMatch === true
        ? `Serial matched (${meterCheck.meterSerialOnDevice || meterCheck.meterSerialOnBill}).`
        : meterCheck.serialMatch === false
        ? `Serial mismatch: bill ${meterCheck.meterSerialOnBill || "?"} vs meter ${meterCheck.meterSerialOnDevice || "?"}.`
        : "Meter serial not clearly visible on both images.";

    const meterPassed =
      meterCheck.status !== "unreadable" &&
      meterCheck.serialMatch !== false &&
      meterCheck.status !== "overbilled";

    checks.push({
      name: "Meter Serial & Reading Check",
      passed: meterPassed,
      expected: meterCheck.meterSerialOnBill || "Matching meter reading",
      actual:
        meterCheck.status === "unreadable"
          ? "Unreadable"
          : meterCheck.status === "overbilled"
          ? `+${meterCheck.discrepancyKwh} kWh over`
          : meterCheck.serialMatch === false
          ? "Serial mismatch"
          : "Matched",
      detail:
        meterCheck.status === "unreadable"
          ? `Could not clearly read physical meter digits. ${serialNote}`
          : meterCheck.status === "overbilled"
          ? `Billed reading exceeds physical meter by ${meterCheck.discrepancyKwh} kWh. ${serialNote}`
          : `Physical meter aligns with statement. ${serialNote}`,
    });
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const rawConfidence = Math.round(
    (passedCount / checks.length) * 88 + (sumMatches ? 12 : 0) - Math.min(20, absDelta)
  );
  const confidenceScore = Math.max(35, Math.min(99, rawConfidence));

  const status: "verified" | "warning" | "repaired" =
    sumMatches && positiveValues
      ? wasRepaired
        ? "repaired"
        : "verified"
      : "warning";

  return {
    status,
    confidenceScore,
    lineItemsSum,
    deltaAmount,
    checks,
  };
}