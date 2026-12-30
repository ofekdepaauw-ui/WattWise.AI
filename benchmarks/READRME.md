# WattWise Multi-Bill Evaluation Suite

This benchmark suite tracks **extraction accuracy, deterministic math verification, currency detection, and cost per audit** across English, Hebrew (RTL), and European utility bill formats.

## Test Matrix

| ID | Language | Currency | Scenario | Expected Verification | Status |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `B-01` | English (US) | `$` | Residential bill + hidden riders | `verified` (±2%) | ✅ Sample Ready |
| `B-02` | English (US) | `$` | Time-of-Use peak penalty spike | `verified` (±2%) | ✅ Sample Ready |
| `B-03` | English (US) | `$` | Bundled add-on subscription bloat | `verified` (±2%) | ✅ Sample Ready |
| `B-04` | Hebrew (RTL) | `₪` | Redacted household bill (חברת החשמל / private) | Live run pending `NEBIUS_API_KEY` | ⏳ Pending Key |
| `B-05` | English (EU) | `€` | Fixed tariff + VAT + grid fee | Live run pending `NEBIUS_API_KEY` | ⏳ Pending Key |

## Target Quality Thresholds (Nebius Token Factory)
- **Math Reconciliation Pass Rate:** ≥ 95% (after automatic 1-pass Vision repair loop)
- **Average Cost per Full Audit:** ≤ $0.005 (using `Nemotron-3.5-Super-VL` + `Nemotron-3_5-Lightning`)
- **End-to-End Audit Latency:** ≤ 12 seconds