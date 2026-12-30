# WattWise.AI Multi-Bill & Meter Evaluation Suite

This benchmark suite tracks **extraction accuracy, deterministic math reconciliation, visual meter cross-check, latency, and exact token cost** across English, Hebrew (RTL), and European utility bill formats.

## Test Matrix

| ID | Language | Currency | Scenario | Expected Verification | Status |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `B-01` | English (US) | `$` | Residential bill + hidden riders (`residential-overcharge`) | `verified` (±2%) | Sample Ready |
| `B-02` | English (US) | `$` | Time-of-Use peak penalty spike (`tou-mismatch`) | `verified` (±2%) | Sample Ready |
| `B-03` | English (US) | `$` | Bundled add-on subscription bloat (`subscription-bloat`) | `verified` (±2%) | Sample Ready |
| `B-04` | Hebrew (RTL) | `₪` | IEC / חברת החשמל estimated reading (`הערכה`) + 18% VAT (`iec-hebrew-estimated`) | `verified` (±2%) + EN/HE dispute | Sample Ready |
| `B-05` | English (EU) | `€` | Fixed tariff + VAT + regulated grid fee | Live run pending `NEBIUS_API_KEY` | Pending Key |
| `M-01` | English / Hebrew | `$` / `₪` | Clear physical meter photo vs. estimated bill | `overbilled` or `verified` + serial check | Pending Key |
| `M-02` | English / Hebrew | `$` / `₪` | Blurry / unreadable meter photo | `unreadable` (must NOT fake `verified`) | Pending Key |

## Running the Harness

### Dry Run (No API Key Required)
Validates `src/lib/mlModelStats.json` schema, confirms `GradientBoostingRegressor` vs. `LinearRegression` baseline, and smoke-tests the FastAPI `/health` and `/predict` endpoints:

```bash
pip install -r ml/requirements.txt
python ml/train_model.py
python benchmarks/eval.py --mode dry-run
```

### Live Run (Requires `NEBIUS_API_KEY`)
Evaluates real redacted bill and meter images against a running Next.js server:

```bash
python benchmarks/eval.py --mode live --fixtures benchmarks/fixtures.json --api-url http://localhost:3000
```

## Target Quality Thresholds (Nebius Token Factory)
- **Math Reconciliation Pass Rate:** ≥ 95% (after verified 1-pass Vision auto-repair loop)
- **Average Cost per Full Audit:** ≤ `$0.005` (`nvidia/Nemotron-3.5-Super-VL` + `nvidia/Nemotron-3_5-Lightning`)
- **End-to-End Audit Latency:** ≤ 12 seconds

## ML Benchmark Results
Latest verified metrics are written automatically to `src/lib/mlModelStats.json` by `ml/train_model.py` and verified by GitHub Actions CI (`.github/workflows/ci.yml`).
