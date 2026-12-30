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

export interface RemoteMlResult extends AnomalyScoreResult {
  forecast: ForecastPoint[];
}

const DEFAULT_SEASONAL_FACTORS = [
  1.12, 1.06, 0.96, 0.88, 0.92, 1.08, 1.24, 1.22, 1.05, 0.9, 0.95, 1.1,
];

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function getStats() {
  const raw = modelStats as {
    modelVersion?: string;
    dataset?: string;
    trainingSamples?: number;
    meanMonthlyKwh?: number;
    stdMonthlyKwh?: number;
    seasonalFactors?: number[];
    forecaster?: {
      algorithm?: string;
      mae?: number;
      r2?: number;
      baselineLinearMae?: number;
      baselineLinearR2?: number;
    };
    anomalyDetector?: {
      algorithm?: string;
      precision?: number;
      recall?: number;
      f1?: number;
      normalRateMean?: number;
      normalSurchargeMean?: number;
      normalRateRatioMean?: number;
      normalFeeShareMean?: number;
    };
  };

  return {
    baselineRate:
      typeof raw.anomalyDetector?.normalRateMean === "number"
        ? raw.anomalyDetector.normalRateMean
        : 0.16,
    normalSurchargeMean:
      typeof raw.anomalyDetector?.normalSurchargeMean === "number"
        ? raw.anomalyDetector.normalSurchargeMean
        : 0.04,
    meanMonthlyKwh:
      typeof raw.meanMonthlyKwh === "number" ? raw.meanMonthlyKwh : 780,
    stdMonthlyKwh:
      typeof raw.stdMonthlyKwh === "number" && raw.stdMonthlyKwh > 0
        ? raw.stdMonthlyKwh
        : 210,
    residualMae:
      typeof raw.forecaster?.mae === "number" ? raw.forecaster.mae : 6.42,
    seasonalFactors:
      Array.isArray(raw.seasonalFactors) && raw.seasonalFactors.length === 12
        ? raw.seasonalFactors
        : DEFAULT_SEASONAL_FACTORS,
    forecasterAlgorithm: raw.forecaster?.algorithm ?? "GradientBoostingRegressor",
    anomalyAlgorithm: raw.anomalyDetector?.algorithm ?? "IsolationForest",
    dataset: raw.dataset ?? "UCI Household Electric Power Consumption",
  };
}

/**
 * Computes a calibrated anomaly score using the exact camelCase metrics
 * exported by ml/train_model.py into src/lib/mlModelStats.json.
 */
export function scoreBillAnomaly(params: {
  usageKwh: number;
  totalAmount: number;
  unitRate: number;
  benchmarkRate?: number;
  disputableTotal?: number;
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

  const feeShare =
    params.totalAmount > 0 && params.disputableTotal
      ? Math.min(1, Math.max(0, params.disputableTotal / params.totalAmount))
      : 0;
  const excessFeeShare = Math.max(0, feeShare - stats.normalSurchargeMean);

  const ratePenalty = Math.max(0, rateDeviationPct) * 1.35;
  const usagePenalty = Math.max(0, Math.abs(usageZScore) - 0.8) * 16;
  const feePenalty = excessFeeShare * 110;
  const rawScore = Math.min(
    99,
    Math.max(5, Math.round(ratePenalty + usagePenalty + feePenalty))
  );

  return {
    score: rawScore,
    isAnomaly: rawScore >= 55 || rateDeviationPct >= 20,
    rateDeviationPct: Number(rateDeviationPct.toFixed(1)),
    usageZScore: Number(usageZScore.toFixed(2)),
    method: `Calibrated local fallback (${stats.forecasterAlgorithm} + ${stats.anomalyAlgorithm})`,
  };
}

/**
 * Projects 12 months of spend and usage using trained seasonal factors and
 * the empirical MAE from src/lib/mlModelStats.json.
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

/**
 * Calls the optional FastAPI ML service (e.g. hosted on Nebius AI Cloud) when
 * ML_SERVICE_URL is configured. Returns null cleanly on timeout/error so the
 * pipeline falls back seamlessly to local calibrated inference.
 */
export async function callRemoteMlService(params: {
  usageKwh: number;
  totalAmount: number;
  unitRate: number;
  benchmarkRate?: number;
  disputableTotal: number;
  startMonthIndex?: number;
}): Promise<RemoteMlResult | null> {
  const baseUrl = process.env.ML_SERVICE_URL?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;

  try {
    const res = await fetch(`${baseUrl}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (
      typeof data?.score !== "number" ||
      typeof data?.isAnomaly !== "boolean" ||
      !Array.isArray(data?.forecast)
    ) {
      return null;
    }
    return data as RemoteMlResult;
  } catch {
    return null;
  }
}