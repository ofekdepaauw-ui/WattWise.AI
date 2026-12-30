import type { SampleBill } from "@/lib/sampleBills";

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

export function verifyBillMath(
  bill: SampleBill,
  currency: string,
  wasRepaired = false
): BillVerification {
  const lineItemsSum = Math.round(
    bill.lineItems.reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100
  ) / 100;

  const deltaAmount = Math.round((lineItemsSum - bill.totalAmount) * 100) / 100;
  const absDelta = Math.abs(deltaAmount);
  const tolerance = Math.max(0.5, bill.totalAmount * 0.02); // ±2% or 0.50 rounding tolerance

  const sumMatches = absDelta <= tolerance;

  const expectedEnergy = Math.round(bill.kwhUsed * bill.ratePerKwh * 100) / 100;
  const energyItems = bill.lineItems
    .filter((i) => i.category === "energy")
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);
  const energyDelta = Math.abs(energyItems - expectedEnergy);
  const energyMatches =
    bill.kwhUsed > 0 && energyDelta <= Math.max(2.0, expectedEnergy * 0.1);

  const positiveValues =
    bill.totalAmount > 0 &&
    bill.kwhUsed > 0 &&
    bill.lineItems.every((i) => Number(i.amount) >= 0);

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
        : "Differs by >10% (possible tiered or peak/off-peak split)",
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

  const passedCount = checks.filter((c) => c.passed).length;
  const rawConfidence = Math.round(
    (passedCount / checks.length) * 88 + (sumMatches ? 12 : 0) - Math.min(20, absDelta)
  );
  const confidenceScore = Math.max(35, Math.min(99, rawConfidence));

  const status: "verified" | "warning" | "repaired" = sumMatches && positiveValues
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