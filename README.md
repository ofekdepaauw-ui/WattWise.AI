# ⚡ WattWise.AI — Self-Verifying Electricity Bill & Meter Auditor

**Live Demo:** https://wattwise-khaki.vercel.app  
**License:** MIT (see `LICENSE` at repository root)

WattWise.AI helps households stop silently overpaying on electricity bills. Upload a PDF (up to 2 pages) or photo of an **English or Hebrew (RTL, `₪`)** electricity bill—optionally redacted in your browser and paired with a photo of your **physical electric meter**—to extract structured line items with visual evidence boxes, verify bill math with a self-repair loop, score anomalies with trained ML, ground live competing rates via Tavily, and draft ready-to-send **English / Hebrew** dispute emails.

## 🏆 Hackathon Alignment (Nebius AI Builder Hackathon)
- **Direct Nebius Token Factory Inference (`https://api.tokenfactory.nebius.com/v1/`, zero third-party routers):**
  - **`nvidia/Nemotron-3.5-Super-VL`** — Multilingual (English + Hebrew RTL `₪`/`$`/`€`/`£`) PDF/image extraction with optional normalized bounding-box evidence regions, **verified 1-pass math auto-repair loop** (keeps Pass 2 only if error strictly decreases), and **multi-image Bill + Physical Electric Meter Photo Cross-Check** (serial number match + `הערכה` Estimated vs. `קריאה` Actual detection + honest unreadable handling).
  - **`nvidia/Nemotron-3_5-Lightning`** — Accessible plain-English summary, live-rate-grounded **bilingual EN/HE dispute emails**, and the guarded **WattWise Assistant** chatbot.
- **Nebius AI Cloud-Ready ML Service (`ml/server.py` + `ml/Dockerfile`):**
  - FastAPI service serving real **`GradientBoostingRegressor`** 12-month seasonal forecasts and **`IsolationForest`** anomaly scores trained on the **UCI Household Electric Power Consumption** dataset using dimensionless, currency-agnostic features (`rate_ratio_vs_regional`, `fee_share_of_total`, `usage_z_score`).
  - Wired into `/api/analyze` via `ML_SERVICE_URL` with clean automatic fallback to synced local inference (`src/lib/mlInference.ts`).
- **Live Web Grounding:** **Tavily Search API** runs *before* drafting (localized for Hebrew/`₪` vs. `$`/`€`/`£`) so live competing offers are grounded directly into both the summary and dispute email.

## ✨ Key Features
- **Visual Evidence Grounding:** Renders normalized `[ymin, xmin, ymax, xmax]` highlight overlays directly over flagged line items on the bill and the LCD/dial register on the physical meter photo.
- **Multi-Image Meter Cross-Check:** Detects meter type, serial number match, and reading basis (`Estimated / הערכה` vs. `Actual / קריאה`), computes exact kWh overbilling, and flags unreadable photos instead of faking a pass.
- **Verified Math Auto-Repair Loop:** Reconciles 4 deterministic checks (Line-Item Sum, `kWh × Rate`, Non-Negative Sanity, and Meter Serial/Reading) and displays exact **Before → After Repair Diff** inside the live Agent Execution Trace.
- **Client-Side Privacy Redactor:** Optional **"Blur Private Info"** toggle opens an in-browser HTML5 canvas tool to black out your name, address, or ID/account number before the image leaves your device.
- **Cross-Bill Drift Detection:** Compares consecutive saved bills from the same provider and currency to catch silent rate hikes and sudden bill jumps.
- **4-Tab Accessible Workspace:** `Overview` (with 12-month forecast), `Flagged Fees` (interactive checkboxes synced to dispute email while preserving meter-overbill claims), `What-If Simulator`, and `Dispute & Sources` (bilingual EN/HE email toggle, live token/cost telemetry, Print/PDF, Read Aloud, Large Text, Dark/Light theme).
- **Real Token & Cost Telemetry:** Tracks exact `prompt_tokens`, `completion_tokens`, and USD cost per audit using Nebius Token Factory pricing (`$0.30/$0.90` per 1M for Super VL, `$0.06/$0.24` per 1M for Lightning).
- **Credit Safeguards:** 12 req/min rate limiter, strict `max_tokens` caps, 4 MB image / 10 MB PDF limits, and off-topic Assistant blocklist (English & Hebrew).

## 🏗️ System Architecture

```text
PDF / Bill Image (+ optional Browser Privacy Redactor) + Optional Meter Photo
   │
   ▼
1. Vision Extract + Auto-Repair  ──► nvidia/Nemotron-3.5-Super-VL (Nebius Token Factory)
   │                                  (EN + Hebrew RTL, bboxes, serial, הערכה/קריאה)
   ▼
2. 4-Point Deterministic Verify  ──► verifyBillMath() + Before/After Repair Diff
   │
   ▼
3. Trained ML Service            ──► FastAPI ml/server.py (ML_SERVICE_URL on Nebius AI Cloud)
   │                                  or synced local fallback (src/lib/mlInference.ts)
   ▼
4. Live Rate Grounding           ──► Tavily Search API (localized EN / HE tariff search)
   │
   ▼
5. Grounded Summary & Dispute    ──► nvidia/Nemotron-3_5-Lightning (Nebius Token Factory)
   │                                  (EN summary, bilingual EN/HE email, guarded Assistant)
   ▼
4-Tab Workspace + Live Agent Trace + Token/Cost Telemetry + Print/PDF
```

## 🚀 Local Setup (Windows / Mac / Linux)

```bash
git clone https://github.com/ofekdepaauw-ui/WattWise.AI.git
cd WattWise.AI
npm install --legacy-peer-deps
```

Create a `.env.local` file in the root folder:

```env
NEBIUS_API_KEY=your_nebius_token_factory_key
TAVILY_API_KEY=your_tavily_api_key
# Optional: URL of your deployed FastAPI ML service (ml/server.py)
# ML_SERVICE_URL=https://your-ml-service.example.com
```

Run locally:

```bash
npm run dev
```

*(On Windows PowerShell, use `npm.cmd install --legacy-peer-deps` and `npm.cmd run dev` if `.ps1` shims are blocked.)*

Open `http://localhost:3000` in your browser. When `NEBIUS_API_KEY` is not configured, WattWise runs in **Smart Demo Mode** (including a built-in **Hebrew RTL `₪` IEC Estimated Reading** sample bill with simulated meter overcharge and bilingual EN/HE dispute emails).

## 🧠 Reproducible ML Training & FastAPI Service

```bash
pip install -r ml/requirements.txt
python ml/train_model.py
python benchmarks/eval.py --mode dry-run
```

Run the FastAPI inference server locally:

```bash
cd ml && uvicorn server:app --host 0.0.0.0 --port 8000
```

Or deploy via Docker (`ml/Dockerfile`):

```bash
docker build -t wattwise-ml ./ml
docker run -p 8000:8000 wattwise-ml
```

Verified ML metrics are stored in `src/lib/mlModelStats.json` and continuously validated by `.github/workflows/ci.yml`:

| Metric | Value | Notes |
| :--- | :---: | :--- |
| **Dataset** | `830` profiles | Real UCI Household Electric Power Consumption (12 months) |
| **`GradientBoostingRegressor`** | **MAE `$4.39` · R² `0.9871`** | Held-out 80/20 split |
| `LinearRegression` Baseline | MAE `$26.86` · R² `0.5572` | 6.1× higher error than GBDT on nonlinear seasonality |
| **`IsolationForest` (held-out)** | **P `100%` · R `100%` · F1 `100%`** | Calibrated on dimensionless features (see `benchmarks/README.md` honesty note) |
| **FastAPI `/predict` Latency** | `~30 ms` | Measured in CI dry-run (`benchmarks/eval.py --mode dry-run`) |

## 📄 License
Open-sourced under the **MIT License**.