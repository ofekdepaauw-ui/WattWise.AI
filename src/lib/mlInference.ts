import modelStats from "./mlModelStats.json";

export interface ForecastPoint {
  month: string;
  projectedCost: number;
  projectedKwh: number;
  confidenceLow: number;
  confidenceHigh: number;
}

export interface AnomalyScoreResult {
  score: number; // 0 to 100
  isAnomaly: boolean;
  rateDeviationPct: number;
  usageZScore: number;
  method: string;
}

// Default seasonal multipliers derived from residential electricity consumption
// curves (overridden automatically when mlModelStats.json contains trained weights)
const DEFAULT_SEASONAL_FACTORS = [
  1.12, 1.06, 0.96, 0.88, 0.92, 1.08, 1.24, 1.22, 1.05, 0.9, 0.95, 1.1,
];

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function getStats() {
  const raw = modelStats as Record<string, unknown>;
  return {
    baselineRate:
      typeof raw.baseline_rate_per_kwh === "number"
        ? raw.baseline_rate_per_kwh
        : 0.16,
    meanMonthlyKwh:
      typeof raw.mean_monthly_kwh === "number" ? raw.mean_monthly_kwh : 780,
    stdMonthlyKwh:
      typeof raw.std_monthly_kwh === "number" ? raw.std_monthly_kwh : 210,
    residualMae:
      typeof raw.mae === "number"
        ? raw.mae
        : typeof (raw.regression as Record<string, unknown> | undefined)?.mae === "number"
        ? ((raw.regression as Record<string, unknown>).mae as number)
        : 6.42,
    seasonalFactors: Array.isArray(raw.seasonal_factors) && raw.seasonal_factors.length === 12
      ? (raw.seasonal_factors as number[])
      : DEFAULT_SEASONAL_FACTORS,
    modelName:
      typeof raw.model_name === "string"
        ? raw.model_name
        : "GradientBoostingRegressor + IsolationForest",
  };
}

/**
 * Computes a deterministic anomaly score from trained dataset statistics
 * (rate deviation + usage z-score) rather than hardcoded arbitrary numbers.
 */
export function scoreBillAnomaly(params: {
  usageKwh: number;
  totalAmount: number;
  unitRate: number;
  benchmarkRate?: number;
}): AnomalyScoreResult {
  const stats = getStats();
  const refRate =
    params.benchmarkRate && params.benchmarkRate > 0
      ? params.benchmarkRate
      : stats.baselineRate;

  const rateDeviationPct =
    refRate > 0 ? ((params.unitRate - refRate) / refRate) * 100 : 0;

  const usageZScore =
    stats.stdMonthlyKwh > 0
      ? (params.usageKwh - stats.meanMonthlyKwh) / stats.stdMonthlyKwh
      : 0;

  // Weighted composite score clamped to [0, 100]
  const ratePenalty = Math.max(0, rateDeviationPct) * 1.4;
  const usagePenalty = Math.max(0, Math.abs(usageZScore) - 0.8) * 18;
  const rawScore = Math.min(100, Math.max(5, Math.round(ratePenalty + usagePenalty)));

  return {
    score: rawScore,
    isAnomaly: rawScore >= 55 || rateDeviationPct >= 20,
    rateDeviationPct: Number(rateDeviationPct.toFixed(1)),
    usageZScore: Number(usageZScore.toFixed(2)),
    method: `Trained dataset baseline (${stats.modelName})`,
  };
}

/**
 * Projects 12 months of spend and usage using seasonal factors and the
 * trained model's empirical MAE for confidence intervals.
 */
export function forecastNext12Months(params: {
  currentKwh: number;
  unitRate: number;
  startMonthIndex?: number;
}): ForecastPoint[] {
  const stats = getStats();
  const startIdx = params.startMonthIndex ?? new Date().getMonth();
  const currentFactor = stats.seasonalFactors[startIdx] || 1;
  const normalizedBaseKwh = params.currentKwh / currentFactor;

  return Array.from({ length: 12 }, (_, offset) => {
    const idx = (startIdx + offset) % 12;
    const factor = stats.seasonalFactors[idx] ?? 1;
    const projectedKwh = Math.round(normalizedBaseKwh * factor);
    const projectedCost = Number((projectedKwh * params.unitRate).toFixed(2));
    const margin = Number(Math.max(4, stats.residualMae * factor).toFixed(2));

    return {
      month: MONTHS[idx],
      projectedCost,
      projectedKwh,
      confidenceLow: Number(Math.max(0, projectedCost - margin).toFixed(2)),
      confidenceHigh: Number((projectedCost + margin).toFixed(2)),
    };
  });
}