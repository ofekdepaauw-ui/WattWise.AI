# ⚡ WattWise.AI — Self-Verifying Electricity Bill & Meter Auditor

**Live Demo:** https://wattwise-khaki.vercel.app  
**License:** MIT (see `LICENSE` at repository root)

WattWise.AI helps households stop silently overpaying on electricity bills. Upload a PDF (up to 2 pages) or photo of an **English or Hebrew (RTL, `₪`)** electricity bill—optionally redacted in your browser and paired with a photo of your **physical electric meter**—to extract structured line items with visual evidence boxes, verify bill math with a self-repair loop, ground live competing rates via **Tavily Search** before ML scoring, and draft ready-to-send **English / Hebrew** dispute emails plus a printable executive PDF audit dossier.

## 🏆 Hackathon Alignment (Nebius AI Builder Hackathon)
- **Direct Nebius Token Factory Inference (`https://api.tokenfactory.nebius.com/v1/`, zero third-party routers):**
  - **`nvidia/Nemotron-3.5-Super-VL`** — Multilingual (English + Hebrew RTL `₪`/`$`/`€`/`£`) PDF/image extraction with optional normalized bounding-box evidence regions, **verified 1-pass math auto-repair loop** (keeps Pass 2 only if error strictly decreases), and **multi-image Bill + Physical Electric Meter Photo Cross-Check** (serial number match + `הערכה` Estimated vs. `קריאה` Actual detection + honest unreadable handling).
  - **`nvidia/Nemotron-3_5-Lightning`** — Accessible plain-English summary, live-rate-grounded **bilingual EN/HE dispute emails**, and the guarded **WattWise Assistant** chatbot.
- **Nebius AI Cloud-Ready ML Service (`ml/server.py` + `ml/Dockerfile`):**
  - FastAPI service serving real **`GradientBoostingRegressor`** 12-month seasonal forecasts and **`IsolationForest`** anomaly scores trained on the **UCI Household Electric Power Consumption** dataset using dimensionless, currency-agnostic features (`rate_ratio_vs_regional`, `fee_share_of_total`, `usage_z_score`).
  - Wired into `/api/analyze` via `ML_SERVICE_URL` with clean automatic fallback to synced local inference (`src/lib/mlInference.ts`).
- **Live Web Grounding (`src/lib/tavilyMarket.ts`):** **Tavily Search API** runs *before* ML savings & drafting (localized for Hebrew/`₪` vs. `$`/`€`/`£`), extracts conservative competing rates/discounts when snippets match cleanly, and displays clickable source cards with domains and snippets.

## ✨ What's New in v3
- **Real-Time NDJSON Pipeline Streaming:** `/api/analyze` streams live `step_start` and `step_done` events (with true per-step latency) directly into the UI stepper while remaining 100% backward compatible with standard JSON requests (`benchmarks/eval.py --mode live`).
- **Full Bilingual EN / Hebrew RTL Interface:** Top-bar `EN | עברית` toggle flips the entire interface to RTL Hebrew using the `Heebo` Google Font, localized dispute emails, and Hebrew Demo Mode Assistant answers.
- **Visual Evidence Out-of-the-Box:** Built-in high-contrast SVG sample bills and digital meter mockups (`public/samples/`) let judges test numbered, clickable bounding-box overlays and bill↔fee cross-highlighting immediately in Demo Mode.
- **Pre-ML Live Tavily Rate Grounding:** Extracts conservative competing per-kWh offers and Israeli private-supplier percentage discounts before computing savings and drafting disputes.
- **Multi-Bill Cross-Bill Drift Detection:** Compares consecutive saved bills for the same normalized provider and currency across up to 10 prior snapshots.
- **Editorial Redesign & 4-KPI Workspace:** Asymmetric Deep Forest Green (`#053b2c`) hero, 4 balanced KPI cards (Annual Savings, ML Anomaly Score with risk meter bar, Selected Disputable Fees, Unit Rate vs. Live Benchmark), category share bar in Flagged Fees, proportional trace latency bars, `.txt` email download, and clean `mailto:` subject parsing.
- **Formal Printable Audit Dossier:** Dedicated `PrintableAuditReport` prints as a crisp white A4/Letter executive report with verification table, itemized charges, citations, and dispute letter.
- **Hardened Safeguards:** Per-IP sliding-window rate limiters on `/api/analyze` (12/min per IP) and `/api/chat` (20/min per IP) with `Retry-After: 60` headers, custom SVG favicon, OpenGraph metadata, and GitHub Actions upgraded to v7.

## 🏗️ System Architecture

```text
PDF / Bill Image (+ optional Browser Privacy Redactor) + Optional Meter Photo
   │
   ▼
1. Vision Extract + Auto-Repair  ──► nvidia/Nemotron-3.5-Super-VL (Nebius Token Factory)
   │                                  (EN + Hebrew RTL, bboxes, serial, הערכה/קריאה)
   ▼
2. Multi-Image Meter Cross-Check ──► Bill vs. Physical Meter LCD & Serial Match
   │
   ▼
3. Live Rate Grounding           ──► Tavily Search API (src/lib/tavilyMarket.ts)
   │                                  (Conservative competing-rate extraction before ML)
   ▼
4. 4-Point Verify + Drift + ML   ──► verifyBillMath() + Multi-Bill Drift +
   │                                  FastAPI ml/server.py (ML_SERVICE_URL) / local fallback
   ▼
5. Grounded Summary & Dispute    ──► nvidia/Nemotron-3_5-Lightning (Nebius Token Factory)
   │                                  (NDJSON live stream → 4-Tab EN/HE Workspace + Print PDF)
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

Open `http://localhost:3000` in your browser. When `NEBIUS_API_KEY` is not configured, WattWise runs in **Smart Demo Mode** with full visual SVG sample bills & digital meters (including the **Hebrew RTL `₪` IEC Estimated Reading** sample with meter overcharge and bilingual EN/HE dispute emails).

## 🧠 Reproducible ML Training & FastAPI Service

```bash
pip install -r ml/requirements.txt
python ml/train_model.py
python benchmarks/eval.py --mode dry-run
```

Run the FastAPI inference server locally or via Docker (`ml/Dockerfile`):

```bash
cd ml && uvicorn server:app --host 0.0.0.0 --port 8000
# or
docker build -t wattwise-ml ./ml && docker run -p 8000:8000 wattwise-ml
```

Verified ML metrics are stored in `src/lib/mlModelStats.json` and continuously validated by `.github/workflows/ci.yml`:

| Metric | Value | Notes |
| :--- | :---: | :--- |
| **Dataset** | `830` profiles | Real UCI Household Electric Power Consumption (12 months) |
| **`GradientBoostingRegressor`** | **MAE `$4.39` · R² `0.9871`** | Held-out 80/20 split |
| `LinearRegression` Baseline | MAE `$26.86` · R² `0.5572` | 6.1× higher error than GBDT on nonlinear seasonality |
| **`IsolationForest` (held-out)** | **P `100%` · R `100%` · F1 `100%`** | Calibrated on dimensionless features (synthetic anomaly labels — see `benchmarks/README.md`) |
| **FastAPI `/predict` Latency** | `~30 ms` | Measured in CI dry-run (`benchmarks/eval.py --mode dry-run`) |

## 📄 License
Open-sourced under the **MIT License**.