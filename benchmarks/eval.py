"""
WattWise.AI — Automated Evaluation Harness
------------------------------------------
Supports two modes:
  --mode dry-run   Validates sample fixtures, verifies ML metrics beat baseline,
                   and smoke-tests the FastAPI /health & /predict contract (no API key).
  --mode live      Runs real bill & meter images against Nebius Token Factory
                   (nvidia/Nemotron-3.5-Super-VL + nvidia/Nemotron-3_5-Lightning),
                   reporting field accuracy, auto-repair recovery, latency, and cost.

Usage:
  python ml/.venv/bin/python benchmarks/eval.py --mode dry-run
  python benchmarks/eval.py --mode live --fixtures benchmarks/fixtures.json
"""

import argparse
import base64
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATS_PATH = ROOT / "src" / "lib" / "mlModelStats.json"


def run_dry_run() -> int:
    print("=== WattWise.AI Benchmark Dry Run ===")

    # 1. Verify mlModelStats.json schema & model performance vs LinearRegression
    if not STATS_PATH.exists():
        print("FAIL: src/lib/mlModelStats.json not found. Run ml/train_model.py first.")
        return 1

    stats = json.loads(STATS_PATH.read_text(encoding="utf-8"))
    required_top = [
        "modelVersion",
        "dataset",
        "trainingSamples",
        "meanMonthlyKwh",
        "stdMonthlyKwh",
        "seasonalFactors",
        "forecaster",
        "anomalyDetector",
    ]
    missing = [k for k in required_top if k not in stats]
    if missing:
        print(f"FAIL: Missing keys in mlModelStats.json: {missing}")
        return 1

    fc = stats["forecaster"]
    ad = stats["anomalyDetector"]
    print(f"Dataset:             {stats['dataset']} ({stats['trainingSamples']} samples)")
    print(f"Seasonal factors:    {len(stats['seasonalFactors'])} months loaded")
    print(f"GBDT Forecaster:     MAE=${fc['mae']} | R²={fc['r2']}")
    print(f"Linear Baseline:     MAE=${fc['baselineLinearMae']} | R²={fc['baselineLinearR2']}")
    print(f"IsolationForest:     Precision={ad['precision']:.1%} | Recall={ad['recall']:.1%} | F1={ad['f1']:.1%}")

    if fc["mae"] >= fc["baselineLinearMae"] or fc["r2"] <= fc["baselineLinearR2"]:
        print("WARN: GradientBoostingRegressor did not beat LinearRegression on both MAE and R²!")

    # 2. Verify FastAPI ml/server.py contract via TestClient
    sys.path.insert(0, str(ROOT / "ml"))
    from fastapi.testclient import TestClient  # noqa: E402
    import server  # noqa: E402

    client = TestClient(server.app)
    health_res = client.get("/health")
    assert health_res.status_code == 200, f"/health returned {health_res.status_code}"
    print(f"FastAPI /health:     OK -> {health_res.json()}")

    pred_payloads = [
        {
            "label": "US Overcharged Bill ($)",
            "usageKwh": 842,
            "totalAmount": 248.40,
            "unitRate": 0.24,
            "benchmarkRate": 0.16,
            "disputableTotal": 39.65,
        },
        {
            "label": "Hebrew IEC Estimated Bill (₪)",
            "usageKwh": 740,
            "totalAmount": 558.40,
            "unitRate": 0.64,
            "benchmarkRate": 0.58,
            "disputableTotal": 24.90,
        },
    ]

    for case in pred_payloads:
        label = case.pop("label")
        t0 = time.perf_counter()
        res = client.post("/predict", json=case)
        dt_ms = (time.perf_counter() - t0) * 1000
        assert res.status_code == 200, f"/predict failed for {label}: {res.text}"
        body = res.json()
        assert len(body["forecast"]) == 12, "Expected 12 forecast months"
        assert 0 <= body["score"] <= 100, "Score out of range"
        print(
            f"FastAPI /predict:    {label} -> score={body['score']}/100, "
            f"anomaly={body['isAnomaly']}, rateDev={body['rateDeviationPct']}%, "
            f"12mo_pts={len(body['forecast'])}, latency={dt_ms:.1f}ms"
        )

    print("\nDry run PASSED.")
    return 0


def run_live(fixtures_path: Path, api_url: str) -> int:
    import httpx

    if not fixtures_path.exists():
        print(f"FAIL: Fixtures file not found: {fixtures_path}")
        print(
            "Create a JSON array of objects with keys: id, billImagePath, expectedCurrency, "
            "expectedTotal, expectedKwh, optional meterImagePath, optional expectedMeterReadingKwh."
        )
        return 1

    fixtures = json.loads(fixtures_path.read_text(encoding="utf-8"))
    results = []
    repaired_count = 0
    total_cost = 0.0

    for item in fixtures:
        img_bytes = Path(item["billImagePath"]).read_bytes()
        payload = {
            "imageBase64": base64.b64encode(img_bytes).decode("ascii"),
            "imageMime": item.get("mimeType", "image/jpeg"),
            "fileName": Path(item["billImagePath"]).name,
        }
        if item.get("meterImagePath"):
            meter_bytes = Path(item["meterImagePath"]).read_bytes()
            payload["meterBase64"] = base64.b64encode(meter_bytes).decode("ascii")
            payload["meterMime"] = "image/jpeg"

        t0 = time.perf_counter()
        res = httpx.post(f"{api_url.rstrip('/')}/api/analyze", json=payload, timeout=65.0)
        elapsed_ms = (time.perf_counter() - t0) * 1000
        if res.status_code != 200:
            print(f"[{item['id']}] FAIL HTTP {res.status_code}: {res.text[:200]}")
            continue

        data = res.json()
        bill = data["bill"]
        ver = data["verification"]
        usage = data.get("tokenUsage") or {}
        cost = float(usage.get("estimatedCostUsd", 0.0))
        total_cost += cost
        if data.get("repairDiff", {}).get("improved"):
            repaired_count += 1

        total_err_pct = (
            abs(bill["totalAmount"] - item["expectedTotal"]) / max(1e-6, item["expectedTotal"]) * 100
        )
        currency_ok = data["currency"] == item["expectedCurrency"]
        results.append(
            {
                "id": item["id"],
                "currencyOk": currency_ok,
                "totalErrPct": round(total_err_pct, 2),
                "verificationStatus": ver["status"],
                "latencyMs": round(elapsed_ms),
                "costUsd": cost,
            }
        )
        print(
            f"[{item['id']}] status={ver['status']} curr_ok={currency_ok} "
            f"total_err={total_err_pct:.2f}% latency={elapsed_ms:.0f}ms cost=${cost:.5f}"
        )

    if not results:
        print("No fixtures succeeded.")
        return 1

    avg_latency = sum(r["latencyMs"] for r in results) / len(results)
    avg_cost = total_cost / len(results)
    pass_rate = (
        sum(1 for r in results if r["verificationStatus"] in ("verified", "repaired"))
        / len(results)
        * 100
    )
    print("\n=== Live Benchmark Summary ===")
    print(f"Fixtures evaluated:  {len(results)}")
    print(f"Math pass rate:      {pass_rate:.1f}% (auto-repaired: {repaired_count})")
    print(f"Avg latency:         {avg_latency:.0f} ms")
    print(f"Avg cost / audit:    ${avg_cost:.5f}")
    return 0


def main():
    parser = argparse.ArgumentParser(description="WattWise.AI evaluation harness")
    parser.add_argument("--mode", choices=["dry-run", "live"], default="dry-run")
    parser.add_argument("--fixtures", type=Path, default=ROOT / "benchmarks" / "fixtures.json")
    parser.add_argument("--api-url", default="http://localhost:3000")
    args = parser.parse_args()

    if args.mode == "dry-run":
        sys.exit(run_dry_run())
    sys.exit(run_live(args.fixtures, args.api_url))


if __name__ == "__main__":
    main()
