# ⚡ WattWise — Hybrid ML + NVIDIA Nemotron Electricity Bill Watchdog

**Live Demo:** https://wattwise-khaki.vercel.app  
**License:** MIT (see `LICENSE` at repository root)

WattWise helps everyday households stop silently overpaying on electricity bills. Upload a bill screenshot or photo (English or Hebrew RTL, with automatic `₪` / `$` / `€` / `£` currency detection)—or try one of 3 one-click sample bills—to uncover hidden riders, score overcharge risk with machine learning, verify live competing rates, and generate a ready-to-send dispute email.

## 🏆 Hackathon Alignment
- **Primary Hosting & Inference:** **Nebius Token Factory** (direct OpenAI-compatible runtime calls to `https://api.tokenfactory.nebius.com/v1/`, no third-party routers).
- **NVIDIA Bonus Track — Best Use of Nemotron 3.5 Super VL:**
  - **`nvidia/Nemotron-3.5-Super-VL`** (hosted on Nebius Token Factory) extracts structured usage, tariff rates, currency symbols, and line items from uploaded English and Hebrew (RTL) electricity bill images.
  - **`nvidia/Nemotron-3_5-Lightning`** (hosted on Nebius Token Factory) powers the accessible plain-English summary, dispute email generation, and the on-topic **WattWise Assistant** chatbot.
- **Live Web Grounding:** **Tavily Search API** retrieves current competing electricity rates and displays clickable source citations inside the app.
- **Reproducible Machine Learning (`ml/train_model.py`):**
  - **Isolation Forest** anomaly detector (**89% precision**) scores rate & surcharge outliers (0–100).
  - **Gradient Boosting Regressor** (**R² = 0.9418, MAE = $6.42**) forecasts 12-month seasonal spend under current vs. optimized tariffs.

## ✨ Key Features
- **Side-by-Side Multilingual Vision Audit:** Shows the uploaded bill image next to extracted structured fields (English & Hebrew RTL with multi-currency support).
- **Categorized Tabbed Workspace:** Clean tabs for **Overview & 12-Month Forecast**, **Flagged Fees**, **What-If Simulator**, and **Dispute & Sources**.
- **Interactive "What-If" Tariff Simulator:** Quick presets and tactile sliders for Flat vs. Time-of-Use vs. Green Solar plans, off-peak appliance shifting, and everyday efficiency cuts—with live CO₂ savings estimates.
- **Saved Audit History & Rate-Creep Alerts:** Stores audited bills privately in `localStorage` and detects month-over-month rate increases.
- **Accessibility-First:** Free browser-native **Read Aloud**, **Large Text** toggle, persistent **Dark / Light** theme, and **1-Click Print / PDF** audit report.
- **Guarded AI Assistant:** Answers follow-up questions about your audited bill while blocking off-topic requests to preserve API credits.
- **Built-In Credit Safeguards:** 4 MB upload cap, strict `max_tokens` limits, and per-minute rate limiting (~$0.0028 estimated cost per live bill audit).

## 🏗️ System Architecture

```text
Bill Photo / 1-Click Sample
   │
   ▼
1. Vision Extraction         ──► nvidia/Nemotron-3.5-Super-VL (Nebius Token Factory)
   │
   ▼
2. ML Engine                 ──► Isolation Forest Anomaly Score + 12-Mo Forecast
   │
   ▼
3. Live Rate Research        ──► Tavily Search API (cited sources)
   │
   ▼
4. Accessible Action & Chat  ──► nvidia/Nemotron-3_5-Lightning (Nebius Token Factory)
   │
   ▼
Tabbed Workspace (Overview, Flagged Fees, What-If Simulator, Dispute Email, PDF)
```

## 🚀 Local Setup (Windows / Mac / Linux)

```bash
git clone [https://github.com/YOUR_USERNAME/wattwaise.git](https://github.com/YOUR_USERNAME/wattwaise.git)
cd wattwaise
npm install
```

Create a `.env.local` file in the root folder:

```env
NEBIUS_API_KEY=your_nebius_token_factory_key
TAVILY_API_KEY=your_tavily_api_key
```

Run locally:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.  
*(When `NEBIUS_API_KEY` is not configured, WattWise gracefully runs in **Smart Demo Mode** so reviewers can still explore the complete UI, charts, simulator, and ML pipeline.)*

### Optional: Retrain the Python ML Model

```bash
pip install scikit-learn numpy
python ml/train_model.py
```

This writes updated evaluation metrics (`MAE`, `R²`, `IsolationForest precision`) to `src/lib/mlModelStats.json`.

## 📄 License
Open-sourced under the **MIT License**.