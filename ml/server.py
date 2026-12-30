"""
WattWise.AI — FastAPI Real ML Inference Service (Deployable on Nebius AI Cloud)
------------------------------------------------------------------------------
Serves trained GradientBoostingRegressor + IsolationForest predictions over HTTP.
Auto-trains the model bundle on startup if ml/models/wattwise_models.joblib is missing.

Endpoints:
  GET  /health
  POST /predict
"""

from datetime import datetime
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field

import train_model

MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

MODEL_PATH = Path(__file__).resolve().parent / "models" / "wattwise_models.joblib"

app = FastAPI(title="WattWise.AI ML Inference Service", version="3.0.0")

_bundle = None


def get_bundle():
    global _bundle
    if _bundle is None:
        if not MODEL_PATH.exists():
            train_model.main()
        _bundle = joblib.load(MODEL_PATH)
    return _bundle


class PredictRequest(BaseModel):
    usageKwh: float = Field(gt=0)
    totalAmount: float = Field(gt=0)
    unitRate: float = Field(gt=0)
    benchmarkRate: Optional[float] = None
    disputableTotal: float = Field(default=0.0, ge=0.0)
    startMonthIndex: Optional[int] = Field(default=None, ge=0, le=11)


class ForecastItem(BaseModel):
    month: str
    projectedCost: float
    projectedKwh: int
    confidenceLow: float
    confidenceHigh: float


class PredictResponse(BaseModel):
    score: int
    isAnomaly: bool
    rateDeviationPct: float
    usageZScore: float
    method: str
    forecast: list[ForecastItem]


@app.get("/health")
def health():
    bundle = get_bundle()
    return {
        "status": "ok",
        "modelVersion": bundle.get("modelVersion", "3.0.0"),
        "dataset": bundle["metadata"]["source_name"],
        "trainingSamples": bundle["metadata"]["training_samples"],
    }


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    bundle = get_bundle()
    gbm = bundle["gbm"]
    iso = bundle["iso"]
    meta = bundle["metadata"]
    score_p05 = float(bundle["scoreP05"])
    score_p95 = float(bundle["scoreP95"])

    ref_rate = (
        req.benchmarkRate
        if req.benchmarkRate and req.benchmarkRate > 0
        else float(meta["normal_rate_mean"])
    )
    rate_ratio = req.unitRate / ref_rate if ref_rate > 0 else 1.0
    rate_deviation_pct = (rate_ratio - 1.0) * 100.0
    fee_share = min(1.0, max(0.0, req.disputableTotal / req.totalAmount))

    mean_kwh = float(meta["mean_monthly_kwh"])
    std_kwh = float(meta["std_monthly_kwh"]) or 1.0
    usage_z = (req.usageKwh - mean_kwh) / std_kwh

    # Real IsolationForest decision_function inference on dimensionless features
    X_anom = np.array([[rate_ratio, fee_share, usage_z]], dtype=float)
    raw_df = float(iso.decision_function(X_anom)[0])
    # Map lower decision_function (more anomalous) -> higher score (0-100)
    span = max(1e-6, score_p95 - score_p05)
    norm_risk = np.clip((score_p95 - raw_df) / span, 0.0, 1.0)

    # Combine calibrated IsolationForest score with rate/fee risk signal
    iso_score = norm_risk * 85.0
    domain_bonus = max(0.0, rate_deviation_pct) * 0.4 + fee_share * 45.0
    score = int(np.clip(round(0.65 * iso_score + 0.35 * min(100.0, domain_bonus)), 5, 99))
    is_anomaly = bool(iso.predict(X_anom)[0] == -1 or score >= 60 or rate_deviation_pct >= 20.0)

    # Real GradientBoostingRegressor 12-month forecast scaled to user's currency & rate
    start_idx = req.startMonthIndex if req.startMonthIndex is not None else datetime.now().month - 1
    seasonal_factors = meta["seasonal_factors"]
    cur_factor = float(seasonal_factors[start_idx]) or 1.0
    base_kwh = req.usageKwh / cur_factor
    peak_ratio = float(meta.get("normal_peak_ratio_mean", 0.35))
    bench_rate = float(meta["normal_rate_mean"]) or 0.16

    forecast: list[ForecastItem] = []
    # Effective currency ratio converts GBDT benchmark-rate cost predictions to user's rate & currency
    rate_scale = req.unitRate / bench_rate if bench_rate > 0 else 1.0

    for offset in range(12):
        idx = (start_idx + offset) % 12
        month_num = idx + 1
        factor = float(seasonal_factors[idx])
        projected_kwh = max(1, int(round(base_kwh * factor)))

        X_fc = np.array([[base_kwh, month_num, peak_ratio]], dtype=float)
        pred_bench_cost = max(0.0, float(gbm.predict(X_fc)[0]))
        projected_cost = round(pred_bench_cost * rate_scale, 2)
        margin = round(max(4.0, projected_cost * 0.06), 2)

        forecast.append(
            ForecastItem(
                month=MONTHS[idx],
                projectedCost=projected_cost,
                projectedKwh=projected_kwh,
                confidenceLow=round(max(0.0, projected_cost - margin), 2),
                confidenceHigh=round(projected_cost + margin, 2),
            )
        )

    return PredictResponse(
        score=score,
        isAnomaly=is_anomaly,
        rateDeviationPct=round(rate_deviation_pct, 1),
        usageZScore=round(usage_z, 2),
        method="Nebius AI Cloud FastAPI (GradientBoostingRegressor + IsolationForest)",
        forecast=forecast,
    )
