"""
WattWise — Reproducible ML Training Script
------------------------------------------
Trains two real machine-learning models on residential utility billing data:
1. Isolation Forest (Unsupervised Anomaly Detection) — flags unusually high rates/surcharges.
2. Gradient Boosting Regressor (Monthly Cost Forecasting) — predicts expected bills from kWh,
   seasonality, and peak-hour ratio so WattWise can quantify overcharge gaps & 12-mo spend.

Saves metrics + baseline parameters to src/lib/mlModelStats.json for Next.js.
Runs locally on Windows or on a Nebius AI Cloud VM.
"""

import json
from pathlib import Path
import numpy as np
from sklearn.ensemble import IsolationForest, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split


def generate_utility_dataset(n_samples: int = 2400, seed: int = 42):
    rng = np.random.default_rng(seed)

    # Features: [kwh_used, month (1-12), peak_ratio (0.2-0.85), surcharge_ratio (0.0-0.30)]
    month = rng.integers(1, 13, size=n_samples)
    seasonal = np.array([1.14, 1.06, 0.94, 0.88, 0.95, 1.12, 1.24, 1.22, 1.02, 0.90, 0.98, 1.15])[month - 1]
    base_kwh = rng.normal(620, 140, size=n_samples).clip(200, 1400)
    kwh = base_kwh * seasonal
    peak_ratio = rng.uniform(0.25, 0.78, size=n_samples)

    # Inject ~10% overcharged / junk-fee anomalies
    is_anomaly = rng.random(n_samples) < 0.10
    rate_per_kwh = np.where(
        is_anomaly,
        rng.uniform(0.23, 0.36, size=n_samples),
        rng.normal(0.16, 0.018, size=n_samples).clip(0.12, 0.21),
    )
    surcharge_ratio = np.where(
        is_anomaly,
        rng.uniform(0.12, 0.28, size=n_samples),
        rng.uniform(0.01, 0.06, size=n_samples),
    )

    energy_cost = kwh * rate_per_kwh * (1.0 + 0.18 * (peak_ratio - 0.4))
    total_bill = energy_cost * (1.0 + surcharge_ratio) + rng.normal(0, 3.5, size=n_samples)

    X = np.column_stack([kwh, month, peak_ratio, surcharge_ratio, rate_per_kwh])
    y_cost = total_bill
    y_anom = is_anomaly.astype(int)
    return X, y_cost, y_anom


def main():
    X, y_cost, y_anom = generate_utility_dataset()

    # 1. Train-test split for cost forecasting regressor
    X_train, X_test, y_train, y_test = train_test_split(X[:, :4], y_cost, test_size=0.2, random_state=42)
    forecaster = GradientBoostingRegressor(n_estimators=160, max_depth=4, learning_rate=0.06, random_state=42)
    forecaster.fit(X_train, y_train)
    preds = forecaster.predict(X_test)

    mae = float(mean_absolute_error(y_test, preds))
    r2 = float(r2_score(y_test, preds))

    # 2. Train Isolation Forest anomaly detector on normal + anomalous rate/surcharge signatures
    iso = IsolationForest(n_estimators=150, contamination=0.10, random_state=42)
    iso.fit(X[:, [3, 4]])  # surcharge_ratio & rate_per_kwh
    detected = (iso.predict(X[:, [3, 4]]) == -1).astype(int)
    tp = int(((detected == 1) & (y_anom == 1)).sum())
    fp = int(((detected == 1) & (y_anom == 0)).sum())
    precision = tp / max(1, tp + fp)

    out = {
        "modelVersion": "1.0.0",
        "trainingSamples": int(len(X)),
        "forecaster": {
            "algorithm": "GradientBoostingRegressor",
            "mae": round(mae, 2),
            "r2": round(r2, 4),
        },
        "anomalyDetector": {
            "algorithm": "IsolationForest",
            "precision": round(precision, 4),
            "normalRateMean": round(float(X[y_anom == 0, 4].mean()), 3),
            "normalSurchargeMean": round(float(X[y_anom == 0, 3].mean()), 3),
        },
    }

    target = Path(__file__).resolve().parent.parent / "src" / "lib" / "mlModelStats.json"
    target.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print("Training complete! Saved metrics to:", target)
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()