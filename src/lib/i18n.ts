export type UiLang = "en" | "he";

export interface Translations {
  dir: "ltr" | "rtl";
  brandName: string;
  brandTagline: string;
  nav: {
    printPdf: string;
    newAudit: string;
    dark: string;
    light: string;
    largeText: string;
  };
  hero: {
    headlineLead: string;
    headlineAccent: string;
    subtitle: string;
    proof1Title: string;
    proof1Sub: string;
    proof2Title: string;
    proof2Sub: string;
    proof3Title: string;
    proof3Sub: string;
    previewTitle: string;
    previewSub: string;
    previewSteps: Array<{ title: string; detail: string }>;
    uploadTitle: string;
    uploadDesc: string;
    uploadCta: string;
    redactLabel: string;
    meterTitle: string;
    meterInfo: string;
    meterEmpty: string;
    meterAttached: string;
    meterAdd: string;
    meterRemove: string;
    samplesLabel: string;
    samplesWithMeter: string;
    samplesInstant: string;
    pillars: Array<{ title: string; desc: string }>;
  };
  loader: {
    auditing: string;
    yourBill: string;
    liveStream: string;
    doneSuffix: string;
    statuses: {
      pending: string;
      running: string;
      completed: string;
      repaired: string;
      skipped: string;
      fallback: string;
    };
    steps: Array<{ id: string; label: string; sub: string }>;
  };
  audit: {
    modeLive: string;
    modeDemo: string;
    mathRepaired: string;
    mathVerified: string;
    mathWarning: string;
    meterOverbill: string;
    meterUnreadable: string;
    meterVerified: string;
    liveTavilyPill: string;
    traceBtn: string;
    readAloud: string;
    stopAudio: string;
    currentBillLabel: string;
    pass: string;
    check: string;
    traceHeading: string;
    traceTotal: string;
    repairImproved: string;
    repairKept: string;
    kpiSavingsTitle: string;
    kpiSavingsTip: string;
    kpiMonthlyPrefix: string;
    kpiAnomalyTitle: string;
    kpiAnomalyTip: string;
    kpiRiskSuffix: string;
    kpiFeesTitle: string;
    kpiFeesTip: string;
    kpiMeterClaimPrefix: string;
    kpiRateTitle: string;
    kpiRateTip: string;
    kpiBenchmarkLabel: string;
    kpiLiveLabel: string;
    tabs: {
      overview: string;
      fees: string;
      simulator: string;
      action: string;
    };
    meterCardTitle: string;
    basisEstimated: string;
    basisActual: string;
    basisUnknown: string;
    serialMatch: string;
    serialMismatch: string;
    serialLabel: string;
    billedReading: string;
    physicalMeter: string;
    discrepancy: string;
    unreadable: string;
    reviewMeterEmail: string;
    visionCardTitle: string;
    samplePreviewBadge: string;
    fieldProvider: string;
    fieldLanguage: string;
    fieldUsage: string;
    fieldRate: string;
    fieldTotal: string;
    fieldRecommended: string;
    summaryTitle: string;
    summaryTip: string;
    forecastTitle: string;
    forecastSub: string;
    forecastCurrent: string;
    forecastOptimized: string;
    nextStepsTitle: string;
    goToDispute: string;
  };
  overlay: {
    regionsGrounded: string;
    hideBoxes: string;
    showBoxes: string;
    clickHint: string;
  };
  fees: {
    title: string;
    subtitle: string;
    openSimulator: string;
    breakdownTitle: string;
    selectAll: string;
    clearAll: string;
    flaggedBadge: string;
    excludedBadge: string;
    perYearSuffix: string;
    perMonthSuffix: string;
    categories: {
      energy: string;
      delivery: string;
      surcharge: string;
      tax: string;
    };
  };
  simulator: {
    title: string;
    tip: string;
    subtitle: string;
    step1: string;
    step2: string;
    step3: string;
    savedYr: string;
    lowerBill: string;
    newMo: string;
    fromPrefix: string;
    co2Cut: string;
    perYear: string;
    currentBar: string;
    switchBar: string;
    whatIfBar: string;
    monthlyTooltip: string;
    presets: [string, string, string];
    plans: {
      flat: { label: string; desc: string; tip: string };
      tou: { label: string; desc: string; tip: string };
      solar: { label: string; desc: string; tip: string };
    };
    peakTip: string;
    peakMarks: [string, string, string];
    effTip: string;
    effMarks: [string, string, string];
  };
  dispute: {
    title: string;
    reset: string;
    copy: string;
    copied: string;
    downloadTxt: string;
    openMail: string;
    liveGroundedNote: string;
  };
  transparency: {
    title: string;
    tip: string;
    subtitlePrefix: string;
    forecasterR2: string;
    vsLinear: string;
    forecastMae: string;
    anomalyPrecision: string;
    trainingDataset: string;
    reproducible: string;
    honestyNote: string;
    liveSourcesHeading: string;
    pipelineHeading: string;
    modeLabel: string;
    modeLive: string;
    modeDemo: string;
    measuredCostLabel: string;
    benchmarkApplied: string;
  };
  history: {
    title: string;
    subtitlePrefix: string;
    tracked: string;
    totalSavings: string;
    clear: string;
    rateCreepPrefix: string;
    rateCreepMid: string;
    rateCreepSuffix: string;
    scoreLabel: string;
    savePrefix: string;
    perYearSuffix: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    close: string;
    askBtn: string;
    checking: string;
    placeholder: string;
    welcomePrefix: string;
    welcomeSuffix: string;
    starters: string[];
    meterStarter: string;
  };
  redactor: {
    title: string;
    subtitlePrefix: string;
    undo: string;
    reset: string;
    areasRedacted: string;
    cancel: string;
    confirm: string;
  };
  print: {
    reportTitle: string;
    generatedOn: string;
    billDetails: string;
    verificationTitle: string;
    meterSectionTitle: string;
    lineItemsTitle: string;
    colItem: string;
    colCategory: string;
    colStatus: string;
    colAmount: string;
    statusFlagged: string;
    statusStandard: string;
    statusExcluded: string;
    sourcesTitle: string;
    disputeTitle: string;
    footerNote: string;
  };
}

export const TRANSLATIONS: Record<UiLang, Translations> = {
  en: {
    dir: "ltr",
    brandName: "WattWise",
    brandTagline: "Electricity Bill & Meter Auditor",
    nav: {
      printPdf: "Print / PDF",
      newAudit: "New Audit",
      dark: "Dark",
      light: "Light",
      largeText: "Large Text",
    },
    hero: {
      headlineLead: "Stop overpaying on your",
      headlineAccent: "electricity bill.",
      subtitle:
        "Upload a PDF or photo of any English or Hebrew utility bill—optionally pair it with a photo of your physical electric meter to catch estimated-reading overcharges—and leave with visual proof, live market rates, and a ready-to-send dispute email.",
      proof1Title: "Nemotron 3.5 Super VL",
      proof1Sub: "Multimodal OCR + meter cross-check",
      proof2Title: "GBDT R² 0.987",
      proof2Sub: "vs. Linear 0.557 on UCI power data",
      proof3Title: "Live Tavily Rates",
      proof3Sub: "Localized EN / HE tariff grounding",
      previewTitle: "How every audit runs",
      previewSub: "Real-time streamed pipeline",
      previewSteps: [
        {
          title: "1. Vision Extraction & Grounding",
          detail: "Reads English & Hebrew RTL bills with line-item bounding boxes and auto-repairs math.",
        },
        {
          title: "2. Physical Meter Cross-Check",
          detail: "Matches serial plaque and detects Estimated (הערכה) vs. Actual LCD readings.",
        },
        {
          title: "3. Live Tavily Search + ML Score",
          detail: "Pulls real competing offers and scores anomaly risk with GBDT + Isolation Forest.",
        },
        {
          title: "4. Bilingual Dispute & Dossier",
          detail: "Generates plain-English summary, EN/HE dispute email, and formal PDF audit report.",
        },
      ],
      uploadTitle: "Upload Your Bill",
      uploadDesc:
        "PDF (up to 2 pages), PNG, JPG, or WebP. Detects ₪ / $ / € / £ and Hebrew RTL automatically.",
      uploadCta: "Choose PDF or Image",
      redactLabel: "Blur Private Info first",
      meterTitle: "Optional: Physical Meter Photo",
      meterInfo:
        "Pair your bill with a photo of your electric meter so Nemotron 3.5 Super VL can verify the serial number and catch estimated-reading overcharges.",
      meterEmpty: "Catch estimated-reading overbills",
      meterAttached: "Attached",
      meterAdd: "Add Photo",
      meterRemove: "Remove meter photo",
      samplesLabel: "Or try a 1-click sample bill",
      samplesWithMeter: "Meter photo attached",
      samplesInstant: "Includes visual overlays",
      pillars: [
        {
          title: "Visual Evidence Overlays",
          desc: "Every flagged fee and LCD meter register is boxed directly on the source image so nothing is a black box.",
        },
        {
          title: "Self-Verifying Math Loop",
          desc: "Four deterministic checks reconcile sums, kWh × rate, sanity bounds, and meter serials before trusting any output.",
        },
        {
          title: "Actionable Consumer Protection",
          desc: "Grounded Tavily market offers feed straight into editable English & Hebrew dispute emails and printable PDF reports.",
        },
      ],
    },
    loader: {
      auditing: "Auditing",
      yourBill: "your electricity bill",
      liveStream: "Live pipeline stream",
      doneSuffix: "done",
      statuses: {
        pending: "Queued",
        running: "Running…",
        completed: "Done",
        repaired: "Repaired",
        skipped: "Demo",
        fallback: "Fallback",
      },
      steps: [
        { id: "vision", label: "Vision Extract", sub: "Nemotron 3.5 Super VL" },
        { id: "meter_crosscheck", label: "Meter Check", sub: "Bill vs. Physical Meter" },
        { id: "tavily", label: "Live Rate Search", sub: "Tavily Market API" },
        { id: "verify_ml", label: "Math & ML Score", sub: "4 Checks + GBDT / IF" },
        { id: "draft", label: "Dispute Draft", sub: "Nemotron 3.5 Lightning" },
      ],
    },
    audit: {
      modeLive: "LIVE Nebius API",
      modeDemo: "Smart Demo",
      mathRepaired: "Auto-Repaired",
      mathVerified: "Math Verified",
      mathWarning: "Needs Review",
      meterOverbill: "Meter Overbill",
      meterUnreadable: "Meter Unreadable",
      meterVerified: "Meter Verified",
      liveTavilyPill: "Live Rates",
      traceBtn: "Trace",
      readAloud: "Read Summary Aloud",
      stopAudio: "Stop Audio",
      currentBillLabel: "Current Bill",
      pass: "PASS",
      check: "CHECK",
      traceHeading: "Agent Execution Trace",
      traceTotal: "Total",
      repairImproved: "Auto-Repair Verified Improvement:",
      repairKept: "Auto-Repair Checked (Kept Pass 1):",
      kpiSavingsTitle: "Est. Annual Savings",
      kpiSavingsTip: "Updates live as you toggle flagged fees in the Flagged Fees tab.",
      kpiMonthlyPrefix: "approx.",
      kpiAnomalyTitle: "ML Anomaly Score",
      kpiAnomalyTip: "Calibrated from rate deviation vs. benchmark, usage z-score, and disputable fee ratio.",
      kpiRiskSuffix: "Risk",
      kpiFeesTitle: "Selected Disputable Fees",
      kpiFeesTip: "Optional riders or fees currently included in your dispute email.",
      kpiMeterClaimPrefix: "+ meter claim",
      kpiRateTitle: "Unit Rate vs. Benchmark",
      kpiRateTip: "Compares your billed per-kWh rate against the best regional or live Tavily benchmark.",
      kpiBenchmarkLabel: "Target",
      kpiLiveLabel: "Tavily live",
      tabs: {
        overview: "Overview",
        fees: "Flagged Fees",
        simulator: "What-If Simulator",
        action: "Dispute & Sources",
      },
      meterCardTitle: "Physical Meter vs. Utility Bill Cross-Check",
      basisEstimated: "Estimated (הערכה)",
      basisActual: "Actual (קריאה)",
      basisUnknown: "Basis Unknown",
      serialMatch: "Serial Match",
      serialMismatch: "Serial Mismatch",
      serialLabel: "Serial",
      billedReading: "Billed Reading",
      physicalMeter: "Physical Meter",
      discrepancy: "Discrepancy",
      unreadable: "Unreadable",
      reviewMeterEmail: "Review Meter Correction Email",
      visionCardTitle: "Side-by-Side Vision Evidence",
      samplePreviewBadge: "Sample Preview",
      fieldProvider: "Provider",
      fieldLanguage: "Language",
      fieldUsage: "Usage",
      fieldRate: "Unit Rate",
      fieldTotal: "Total Bill",
      fieldRecommended: "Recommended Plan",
      summaryTitle: "Plain-English Summary",
      summaryTip: "Translates confusing utility jargon into 3 direct, clear sentences.",
      forecastTitle: "12-Month ML Spend Forecast",
      forecastSub: "Hover any month to compare current vs. optimized monthly cost",
      forecastCurrent: "Current Plan",
      forecastOptimized: "Optimized Plan",
      nextStepsTitle: "Next Steps",
      goToDispute: "Go to Dispute Email",
    },
    overlay: {
      regionsGrounded: "visual evidence region",
      hideBoxes: "Hide Boxes",
      showBoxes: "Show Boxes",
      clickHint: "Click or hover a region",
    },
    fees: {
      title: "Line-by-Line Bill Audit",
      subtitle: "Toggle any flagged charge to update your dispute email and live savings immediately.",
      openSimulator: "Open What-If Simulator",
      breakdownTitle: "Bill Composition",
      selectAll: "Select All Flagged",
      clearAll: "Clear Optional",
      flaggedBadge: "Flagged • Disputable",
      excludedBadge: "Excluded by you",
      perYearSuffix: "/yr",
      perMonthSuffix: "/mo",
      categories: {
        energy: "Energy",
        delivery: "Delivery",
        surcharge: "Surcharges",
        tax: "Tax / VAT",
      },
    },
    simulator: {
      title: "What-If Tariff Simulator",
      tip: "Test how switching plans or moving heavy appliances off-peak changes your yearly bill.",
      subtitle: "Pick a preset or drag the sliders below",
      step1: "1. Plan Type",
      step2: "2. Shift Appliances Off-Peak",
      step3: "3. Everyday Efficiency Cut",
      savedYr: "Saved/yr",
      lowerBill: "lower bill",
      newMo: "New/mo",
      fromPrefix: "from",
      co2Cut: "CO₂ Cut",
      perYear: "per year",
      currentBar: "Current Bill",
      switchBar: "Plan Switch",
      whatIfBar: "Your What-If",
      monthlyTooltip: "Monthly",
      presets: ["No Habit Change", "Balanced Home", "Max Saver"],
      plans: {
        flat: {
          label: "Flat Fixed",
          desc: "Same rate 24/7",
          tip: "Predictable pricing all day—best if your home runs heavy AC during afternoon hours.",
        },
        tou: {
          label: "Time-of-Use",
          desc: "Cheap nights",
          tip: "Lower rates late at night and early morning—great if you shift laundry, boiler, or EV charging.",
        },
        solar: {
          label: "Green Solar",
          desc: "Lowest + clean",
          tip: "Competitive renewable tariff that cuts both your monthly bill and carbon footprint.",
        },
      },
      peakTip: "Run laundry, dishwasher, water boiler, or EV charger late at night when rates drop.",
      peakMarks: ["0% (No change)", "30% (Laundry + Boiler)", "60% (Max shift)"],
      effTip: "Simple habits like raising AC 1–2°C, LEDs, and killing standby loads.",
      effMarks: ["0% (Same usage)", "15% (1°C AC tweak)", "30% (Deep save)"],
    },
    dispute: {
      title: "Editable Dispute & Meter Correction Email",
      reset: "Reset",
      copy: "Copy Email",
      copied: "Copied!",
      downloadTxt: "Download .txt",
      openMail: "Open in Mail App",
      liveGroundedNote: "Grounded with live Tavily rate citations",
    },
    transparency: {
      title: "Sources, ML Benchmarks & Model Transparency",
      tip: "Live Tavily rate citations, exact NVIDIA models on Nebius Token Factory, and reproducible scikit-learn metrics.",
      subtitlePrefix: "Auditable AI & ML stack",
      forecasterR2: "Forecaster R²",
      vsLinear: "vs Linear",
      forecastMae: "Forecast MAE",
      anomalyPrecision: "Anomaly Precision",
      trainingDataset: "Training Profiles",
      reproducible: "Reproducible (ml/train_model.py)",
      honestyNote:
        "Methodology note: GradientBoostingRegressor metrics are measured on 830 real UCI Household Electric Power Consumption profiles (80/20 split). IsolationForest precision/recall/F1 are evaluated on synthetic anomaly labels (see benchmarks/README.md).",
      liveSourcesHeading: "Live Rate Sources (Tavily)",
      pipelineHeading: "Nebius AI Pipeline",
      modeLabel: "Mode",
      modeLive: "Live Nebius API",
      modeDemo: "Smart Demo",
      measuredCostLabel: "Measured cost",
      benchmarkApplied: "Live benchmark applied to savings calculation",
    },
    history: {
      title: "Saved Audit History",
      subtitlePrefix: "Stored privately in your browser",
      tracked: "tracked",
      totalSavings: "Unique potential savings:",
      clear: "Clear",
      rateCreepPrefix: "Rate-Creep Alert: Your latest audited rate/kWh is",
      rateCreepMid: "higher than your prior saved",
      rateCreepSuffix: "bill.",
      scoreLabel: "Score",
      savePrefix: "Save",
      perYearSuffix: "/yr",
    },
    assistant: {
      title: "WattWise Assistant",
      subtitle: "Bill & energy consultant • On-topic only",
      close: "Close",
      askBtn: "Ask Assistant",
      checking: "Checking your report…",
      placeholder: "Ask about your bill, meter, or report…",
      welcomePrefix: "Hi! I've audited your",
      welcomeSuffix: "bill. Ask me anything about your charges, meter reading, tariffs, or next steps.",
      starters: [
        "Why is my bill so high?",
        "Any follow-up advice on this report?",
        "How do I lower peak costs?",
      ],
      meterStarter: "Explain my meter reading gap",
    },
    redactor: {
      title: "Client-Side Privacy Redactor",
      subtitlePrefix: "Drag black boxes over your name, address, or ID/account number before uploading",
      undo: "Undo",
      reset: "Reset",
      areasRedacted: "area(s) redacted (stays in your browser)",
      cancel: "Cancel",
      confirm: "Audit Redacted Image",
    },
    print: {
      reportTitle: "Electricity Bill & Meter Audit Dossier",
      generatedOn: "Audit Date",
      billDetails: "Statement Details",
      verificationTitle: "4-Point Deterministic Verification",
      meterSectionTitle: "Physical Meter Cross-Check",
      lineItemsTitle: "Itemized Line-by-Line Audit",
      colItem: "Description",
      colCategory: "Category",
      colStatus: "Status",
      colAmount: "Amount",
      statusFlagged: "Flagged",
      statusStandard: "Standard",
      statusExcluded: "Excluded",
      sourcesTitle: "Live Market Sources & ML Models",
      disputeTitle: "Prepared Dispute / Correction Letter",
      footerNote: "Generated by WattWise.AI • Verify all figures before submitting a formal utility dispute.",
    },
  },
  he: {
    dir: "rtl",
    brandName: "WattWise",
    brandTagline: "בודק חשבונות חשמל ומונים",
    nav: {
      printPdf: "הדפסה / PDF",
      newAudit: "בדיקה חדשה",
      dark: "כהה",
      light: "בהיר",
      largeText: "טקסט גדול",
    },
    hero: {
      headlineLead: "תפסיקו לשלם יותר מדי על",
      headlineAccent: "חשבון החשמל.",
      subtitle:
        "העלו PDF או צילום של חשבון חשמל בעברית או באנגלית — אפשר לצרף גם צילום של המונה הפיזי לאיתור חיובי הערכה — וקבלו הוכחה ויזואלית, השוואת תעריפים חיה ומכתב ערעור מוכן לשליחה.",
      proof1Title: "Nemotron 3.5 Super VL",
      proof1Sub: "קריאת מסמכים + הצלבת מונה",
      proof2Title: "GBDT R² 0.987",
      proof2Sub: "מול רגרסיה ליניארית 0.557 (UCI)",
      proof3Title: "תעריפי Tavily חיים",
      proof3Sub: "בדיקת שוק מקומית בעברית ובאנגלית",
      previewTitle: "איך כל בדיקה עובדת",
      previewSub: "זרימה בזמן אמת",
      previewSteps: [
        {
          title: "1. חילוץ ויזואלי ואימות",
          detail: "קורא חשבונות עברית RTL ואנגלית עם תיחום שורות ותיקון מתמטי אוטומטי.",
        },
        {
          title: "2. הצלבת מונה פיזי",
          detail: "משווה מספר סידורי ומזהה קריאת הערכה מול קריאה בפועל על צג ה-LCD.",
        },
        {
          title: "3. חיפוש Tavily + ציון ML",
          detail: "שולף הצעות מתחרות בזמן אמת ומדרג חריגות עם GBDT ו-Isolation Forest.",
        },
        {
          title: "4. מכתב ערעור ודוח PDF",
          detail: "מפיק סיכום פשוט, מייל ערעור בעברית ובאנגלית ודוח הדפסה מסודר.",
        },
      ],
      uploadTitle: "העלאת חשבון חשמל",
      uploadDesc:
        "PDF (עד 2 עמודים), PNG, JPG או WebP. מזהה אוטומטית עברית RTL ו-₪ / $ / € / £.",
      uploadCta: "בחירת PDF או תמונה",
      redactLabel: "הסתרת פרטים אישיים לפני ההעלאה",
      meterTitle: "אופציונלי: צילום מונה פיזי",
      meterInfo:
        "צרפו צילום של המונה החשמלי כדי ש-Nemotron 3.5 Super VL יאמת את המספר הסידורי ויאתר חיובי יתר על קריאה מוערכת.",
      meterEmpty: "איתור פערים בין הערכה לקריאה בפועל",
      meterAttached: "צורף",
      meterAdd: "הוספת צילום",
      meterRemove: "הסרת צילום מונה",
      samplesLabel: "או נסו חשבון לדוגמה בלחיצה אחת",
      samplesWithMeter: "כולל צילום מונה",
      samplesInstant: "כולל תיחום ויזואלי",
      pillars: [
        {
          title: "הוכחה ויזואלית על המסמך",
          desc: "כל עמלה חשודה וצג המונה מסומנים ישירות על גבי התמונה לשקיפות מלאה.",
        },
        {
          title: "לולאת אימות מתמטית",
          desc: "4 בדיקות דטרמיניסטיות מאמתות סכומים, קוט״ש × תעריף, שפיות ומספר מונה.",
        },
        {
          title: "פעולה צרכנית מיידית",
          desc: "הצעות שוק חיות מ-Tavily משתלבות ישר במייל ערעור עריך בעברית ובאנגלית.",
        },
      ],
    },
    loader: {
      auditing: "בודק את",
      yourBill: "חשבון החשמל שלך",
      liveStream: "עדכון שלבים בזמן אמת",
      doneSuffix: "הושלמו",
      statuses: {
        pending: "ממתין",
        running: "רץ…",
        completed: "הושלם",
        repaired: "תוקן",
        skipped: "דמו",
        fallback: "גיבוי",
      },
      steps: [
        { id: "vision", label: "חילוץ ויזואלי", sub: "Nemotron 3.5 Super VL" },
        { id: "meter_crosscheck", label: "בדיקת מונה", sub: "חשבון מול מונה פיזי" },
        { id: "tavily", label: "תעריפים חיים", sub: "חיפוש שוק Tavily" },
        { id: "verify_ml", label: "מתמטיקה ו-ML", sub: "4 בדיקות + GBDT / IF" },
        { id: "draft", label: "ניסוח ערעור", sub: "Nemotron 3.5 Lightning" },
      ],
    },
    audit: {
      modeLive: "Nebius חי",
      modeDemo: "מצב דמו",
      mathRepaired: "תוקן אוטומטית",
      mathVerified: "חישוב מאומת",
      mathWarning: "דרוש בדיקה",
      meterOverbill: "חיוב יתר במונה",
      meterUnreadable: "מונה לא ברור",
      meterVerified: "מונה תואם",
      liveTavilyPill: "תעריפים חיים",
      traceBtn: "עקבות ריצה",
      readAloud: "הקראת הסיכום",
      stopAudio: "עצירת הקראה",
      currentBillLabel: "סה״כ בחשבון",
      pass: "תקין",
      check: "לבדוק",
      traceHeading: "פירוט שלבי הרצה",
      traceTotal: "סה״כ",
      repairImproved: "תיקון אוטומטי שיפר דיוק:",
      repairKept: "תיקון נבדק (נשמר שלב 1):",
      kpiSavingsTitle: "חיסכון שנתי משוער",
      kpiSavingsTip: "מתעדכן מיידית כשמשנים סימון חיובים בלשונית חיובים מסומנים.",
      kpiMonthlyPrefix: "בערך",
      kpiAnomalyTitle: "ציון חריגה ML",
      kpiAnomalyTip: "מחושב לפי סטיית תעריף מול הממוצע, ציון תקן של צריכה ואחוז חיובים אופציונליים.",
      kpiRiskSuffix: "סיכון",
      kpiFeesTitle: "חיובים שנבחרו לערעור",
      kpiFeesTip: "חיובים אופציונליים הכלולים כרגע במכתב הערעור.",
      kpiMeterClaimPrefix: "+ הפרש מונה",
      kpiRateTitle: "תעריף מול יעד",
      kpiRateTip: "משווה את התעריף שלך לקוט״ש מול הצעה תחרותית או נתוני Tavily חיים.",
      kpiBenchmarkLabel: "יעד",
      kpiLiveLabel: "Tavily חי",
      tabs: {
        overview: "סקירה",
        fees: "חיובים מסומנים",
        simulator: "סימולטור מה-אם",
        action: "ערעור ומקורות",
      },
      meterCardTitle: "הצלבת מונה פיזי מול חשבון החשמל",
      basisEstimated: "הערכה (Estimated)",
      basisActual: "קריאה בפועל (Actual)",
      basisUnknown: "סוג קריאה לא ידוע",
      serialMatch: "תאימות סידורי",
      serialMismatch: "אי-תאימות סידורי",
      serialLabel: "מס׳ מונה",
      billedReading: "קריאה בחשבון",
      physicalMeter: "מונה פיזי",
      discrepancy: "פער",
      unreadable: "לא קריא",
      reviewMeterEmail: "למכתב תיקון קריאת מונה",
      visionCardTitle: "הוכחה ויזואלית לצד הנתונים",
      samplePreviewBadge: "דוגמה מומחשת",
      fieldProvider: "ספק",
      fieldLanguage: "שפה",
      fieldUsage: "צריכה",
      fieldRate: "תעריף ליחידה",
      fieldTotal: "סך הכל",
      fieldRecommended: "חלופה מומלצת",
      summaryTitle: "סיכום פשוט וברור",
      summaryTip: "מסכם את ממצאי החשבון בשלושה משפטים ברורים ללא מונחים מסובכים.",
      forecastTitle: "תחזית הוצאות ML ל-12 חודשים",
      forecastSub: "רחפו מעל כל חודש כדי להשוות בין המסלול הנוכחי למסלול המוזל",
      forecastCurrent: "מסלול נוכחי",
      forecastOptimized: "מסלול מותאם",
      nextStepsTitle: "צעדים הבאים",
      goToDispute: "למכתב הערעור",
    },
    overlay: {
      regionsGrounded: "אזורי הוכחה מסומנים",
      hideBoxes: "הסתרת מסגרות",
      showBoxes: "הצגת מסגרות",
      clickHint: "לחצו או רחפו על אזור",
    },
    fees: {
      title: "ביקורת חיובים שורה-אחר-שורה",
      subtitle: "סמנו או בטלו חיובים כדי לעדכן את מכתב הערעור והחיסכון בזמן אמת.",
      openSimulator: "פתיחת סימולטור מה-אם",
      breakdownTitle: "התפלגות החשבון",
      selectAll: "בחירת הכל",
      clearAll: "ניקוי אופציונליים",
      flaggedBadge: "מסומן • לערעור",
      excludedBadge: "הוסר על ידך",
      perYearSuffix: "/שנה",
      perMonthSuffix: "/חודש",
      categories: {
        energy: "צריכה",
        delivery: "רשת והולכה",
        surcharge: "תוספות ועמלות",
        tax: 'מע"מ / מסים',
      },
    },
    simulator: {
      title: "סימולטור תעריפים מה-אם",
      tip: "בדקו כיצד מעבר ספק או העברת מכשירים לשעות שפל משפיעים על החשבון השנתי.",
      subtitle: "בחרו תרחיש או הזיזו את המחוונים",
      step1: "1. סוג מסלול",
      step2: "2. העברת צריכה לשעות שפל",
      step3: "3. התייעלות יומיומית",
      savedYr: "חיסכון/שנה",
      lowerBill: "הוזלה",
      newMo: "חדש/חודש",
      fromPrefix: "מתוך",
      co2Cut: "הפחתת CO₂",
      perYear: "בשנה",
      currentBar: "חשבון נוכחי",
      switchBar: "מעבר מסלול",
      whatIfBar: "התרחיש שלך",
      monthlyTooltip: "חודשי",
      presets: ["ללא שינוי הרגלים", "בית מאוזן", "חיסכון מקסימלי"],
      plans: {
        flat: {
          label: "קבוע אחיד",
          desc: "אותו תעריף 24/7",
          tip: "מחיר צפוי לאורך כל היום — אידיאלי אם יש שימוש כבד במזגן בשעות הצהריים והערב.",
        },
        tou: {
          label: "תעריף לילה",
          desc: "שעות שפל זולות",
          tip: "זול יותר בלילה — מעולה להעברת כביסה, מדיח, דוד או טעינת רכב חשמלי.",
        },
        solar: {
          label: "ירוק / הנחה",
          desc: "זול + נקי",
          tip: "מסלול תחרותי המקטין גם את העלות החודשית וגם את טביעת הפחמן.",
        },
      },
      peakTip: "הפעלת כביסה, מדיח, דוד או עמדת טעינה בלילה כשהתעריף נמוך.",
      peakMarks: ["0% (ללא שינוי)", "30% (כביסה + דוד)", "60% (מקסימום)"],
      effTip: "העלאת המזגן ב-1–2 מעלות, נורות LED וכיבוי מכשירים במצב המתנה.",
      effMarks: ["0% (אותה צריכה)", "15% (1°C במזגן)", "30% (חיסכון עמוק)"],
    },
    dispute: {
      title: "מייל ערעור ותיקון קריאת מונה (עריך)",
      reset: "איפוס",
      copy: "העתקת המייל",
      copied: "הועתק!",
      downloadTxt: "הורדת .txt",
      openMail: "פתיחה באפליקציית מייל",
      liveGroundedNote: "מבוסס על מקורות תעריפים חיים מ-Tavily",
    },
    transparency: {
      title: "מקורות, מדדי ML ושקיפות המודלים",
      tip: "קישורי תעריפים חיים מ-Tavily, שמות המודלים של NVIDIA ב-Nebius ומדדי אימון scikit-learn.",
      subtitlePrefix: "מחסנית AI ו-ML שקופה",
      forecasterR2: "דיוק תחזית R²",
      vsLinear: "מול ליניארי",
      forecastMae: "שגיאה MAE",
      anomalyPrecision: "דיוק זיהוי חריגות",
      trainingDataset: "פרופילי אימון",
      reproducible: "ניתן לשחזור (ml/train_model.py)",
      honestyNote:
        "שקיפות מתודולוגית: מדדי GradientBoostingRegressor נמדדו על 830 פרופילים אמיתיים ממאגר UCI (פיצול 80/20). מדדי IsolationForest נבדקו על תוויות חריגה סינתטיות (ראו benchmarks/README.md).",
      liveSourcesHeading: "מקורות תעריפים חיים (Tavily)",
      pipelineHeading: "צינור Nebius AI",
      modeLabel: "מצב",
      modeLive: "Nebius חי",
      modeDemo: "דמו חכם",
      measuredCostLabel: "עלות מדודה",
      benchmarkApplied: "תעריף חי מ-Tavily הוחל על חישוב החיסכון",
    },
    history: {
      title: "היסטוריית בדיקות שמורה",
      subtitlePrefix: "נשמר באופן פרטי בדפדפן שלך",
      tracked: "חשבונות",
      totalSavings: "חיסכון ייחודי פוטנציאלי:",
      clear: "ניקוי",
      rateCreepPrefix: "התראת התייקרות: התעריף האחרון שלך לקוט״ש גבוה ב-",
      rateCreepMid: "לעומת החשבון הקודם",
      rateCreepSuffix: "שנבדק.",
      scoreLabel: "ציון",
      savePrefix: "חיסכון",
      perYearSuffix: "/שנה",
    },
    assistant: {
      title: "עוזר WattWise",
      subtitle: "יועץ חשמל וחשבונות • בנושא בלבד",
      close: "סגירה",
      askBtn: "שאלו את העוזר",
      checking: "בודק את הדוח…",
      placeholder: "שאלו על החשבון, המונה או הדוח…",
      welcomePrefix: "שלום! בדקתי את החשבון שלך מ-",
      welcomeSuffix: "אפשר לשאול על החיובים, קריאת המונה, תעריפים או צעדים הבאים.",
      starters: [
        "למה החשבון שלי כל כך גבוה?",
        "מה הצעדים הבאים הכי חשובים?",
        "איך להוריד עלויות שעות שיא?",
      ],
      meterStarter: "תסביר את פער קריאת המונה",
    },
    redactor: {
      title: "כלי להסתרת פרטים אישיים בדפדפן",
      subtitlePrefix: "גררו תיבות שחורות מעל שם, כתובת או מספר לקוח לפני ההעלאה של",
      undo: "ביטול פעולה",
      reset: "איפוס",
      areasRedacted: "אזורים הוסתרו (נשאר בדפדפן בלבד)",
      cancel: "ביטול",
      confirm: "בדיקת התמונה המוסתרת",
    },
    print: {
      reportTitle: "תיק ביקורת חשבון חשמל ומונה",
      generatedOn: "תאריך הפקה",
      billDetails: "פרטי החשבון",
      verificationTitle: "4 בדיקות אימות דטרמיניסטיות",
      meterSectionTitle: "הצלבת מונה פיזי",
      lineItemsTitle: "פירוט חיובים שורה-אחר-שורה",
      colItem: "תיאור",
      colCategory: "קטגוריה",
      colStatus: "סטטוס",
      colAmount: "סכום",
      statusFlagged: "מסומן",
      statusStandard: "תקני",
      statusExcluded: "הוסר",
      sourcesTitle: "מקורות שוק חיים ומודלי ML",
      disputeTitle: "טיוטת מכתב ערעור / תיקון",
      footerNote: "הופק באמצעות WattWise.AI • מומלץ לאמת את כל הנתונים לפני שליחת פנייה רשמית.",
    },
  },
};
