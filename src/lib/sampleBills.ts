export interface BillLineItem {
  label: string;
  amount: number;
  category: "energy" | "delivery" | "surcharge" | "tax";
  disputable?: boolean;
  note?: string;
  bbox?: [number, number, number, number]; // Normalized [ymin, xmin, ymax, xmax] in 0..1000
}

export interface SampleBill {
  id: string;
  title: string;
  subtitle: string;
  provider: string;
  period: string;
  kwhUsed: number;
  ratePerKwh: number;
  regionalAvgRate: number;
  totalAmount: number;
  recommendedPlanName: string;
  recommendedRate: number;
  currency?: string;
  language?: string;
  meterSerial?: string;
  readingBasis?: "estimated" | "actual" | "unknown";
  billedReadingKwh?: number;
  demoMeterActualKwh?: number;
  previewImageUrl?: string;
  demoMeterImageUrl?: string;
  demoMeterDisplayBbox?: [number, number, number, number];
  badge?: string;
  lineItems: BillLineItem[];
}

export const SAMPLE_BILLS: SampleBill[] = [
  {
    id: "iec-hebrew-estimated",
    title: "חברת החשמל — Hebrew RTL (Estimated)",
    subtitle: "740 kWh • ₪ • Estimated reading (הערכה) + 18% VAT",
    provider: "Israel Electric Corp (חברת החשמל)",
    period: "November 2026",
    kwhUsed: 740,
    ratePerKwh: 0.64,
    regionalAvgRate: 0.58,
    totalAmount: 558.4,
    recommendedPlanName: "Electra Power / Pazgas 7% Fixed Discount",
    recommendedRate: 0.56,
    currency: "₪",
    language: "Hebrew (RTL)",
    meterSerial: "IEC-7749201",
    readingBasis: "estimated",
    billedReadingKwh: 32410,
    demoMeterActualKwh: 32225,
    previewImageUrl: "/samples/iec-hebrew-bill.svg",
    demoMeterImageUrl: "/samples/iec-hebrew-meter.svg",
    demoMeterDisplayBbox: [270, 200, 550, 800],
    badge: "RTL + Meter",
    lineItems: [
      {
        label: "Base Energy Supply (צריכת חשמל — 740 kWh, ex-VAT)",
        amount: 429.72,
        category: "energy",
        note: "Billed on an estimated reading (הערכה) rather than an actual meter read (קריאה).",
        bbox: [410, 60, 480, 940],
      },
      {
        label: "Fixed Distribution Charge (תשלום קבוע ושימוש ברשת)",
        amount: 18.6,
        category: "delivery",
        note: "Regulated grid connection and distribution fee (non-disputable).",
        bbox: [495, 60, 565, 940],
      },
      {
        label: "Optional Green-Energy Add-On (חבילת חשמל ירוק אופציונלית)",
        amount: 24.9,
        category: "surcharge",
        disputable: true,
        note: "Optional promotional add-on that can be removed or replaced with a discounted private supplier plan.",
        bbox: [580, 60, 650, 940],
      },
      {
        label: 'VAT 18% (מע"מ 18%)',
        amount: 85.18,
        category: "tax",
        note: "Statutory 18% Israeli Value Added Tax on ₪473.22 subtotal.",
        bbox: [665, 60, 735, 940],
      },
    ],
  },
  {
    id: "residential-overcharge",
    title: "Home Electric Bill (Overcharged)",
    subtitle: "842 kWh • Hidden riders + estimated meter overbill",
    provider: "MetroGrid Energy Co.",
    period: "November 2026",
    kwhUsed: 842,
    ratePerKwh: 0.24,
    regionalAvgRate: 0.16,
    totalAmount: 248.4,
    recommendedPlanName: "Fixed Green 12 (Competitive Tier)",
    recommendedRate: 0.155,
    currency: "$",
    language: "English",
    meterSerial: "MG-448912",
    readingBasis: "estimated",
    billedReadingKwh: 48620,
    demoMeterActualKwh: 48478,
    previewImageUrl: "/samples/us-overcharged-bill.svg",
    demoMeterImageUrl: "/samples/us-overcharged-meter.svg",
    demoMeterDisplayBbox: [270, 200, 550, 800],
    badge: "Bill + Meter",
    lineItems: [
      {
        label: "Base Energy Supply (842 kWh @ $0.24)",
        amount: 202.08,
        category: "energy",
        bbox: [390, 60, 452, 940],
      },
      {
        label: "Grid Stabilization Rider",
        amount: 18.5,
        category: "surcharge",
        disputable: true,
        note: "Optional third-party rider rarely disclosed clearly on renewal.",
        bbox: [464, 60, 526, 940],
      },
      {
        label: "Transmission Recovery Fee",
        amount: 14.2,
        category: "delivery",
        disputable: true,
        note: "Often duplicated with base delivery charge.",
        bbox: [538, 60, 600, 940],
      },
      {
        label: "Account Maintenance Charge",
        amount: 6.95,
        category: "surcharge",
        disputable: true,
        note: "Waivable on paperless autopay plans.",
        bbox: [612, 60, 674, 940],
      },
      {
        label: "State & Local Tax",
        amount: 6.67,
        category: "tax",
        bbox: [686, 60, 748, 940],
      },
    ],
  },
  {
    id: "tou-mismatch",
    title: "Time-of-Use Tariff Mismatch",
    subtitle: "690 kWh • High peak-hour penalty charges",
    provider: "PeakPower Utilities",
    period: "November 2026",
    kwhUsed: 690,
    ratePerKwh: 0.29,
    regionalAvgRate: 0.17,
    totalAmount: 231.15,
    recommendedPlanName: "Flat-Rate Essential Home",
    recommendedRate: 0.165,
    currency: "$",
    language: "English",
    meterSerial: "PP-902314",
    readingBasis: "actual",
    billedReadingKwh: 29450,
    demoMeterActualKwh: 29448,
    previewImageUrl: "/samples/tou-mismatch-bill.svg",
    badge: "TOU Analysis",
    lineItems: [
      {
        label: "Peak-Hour Energy (410 kWh @ $0.36)",
        amount: 147.6,
        category: "energy",
        bbox: [410, 60, 480, 940],
      },
      {
        label: "Off-Peak Energy (280 kWh @ $0.19)",
        amount: 53.2,
        category: "energy",
        bbox: [495, 60, 565, 940],
      },
      {
        label: "Peak Demand Capacity Fee",
        amount: 21.0,
        category: "surcharge",
        disputable: true,
        note: "Triggered by a single evening spike; avoidable on a flat tariff.",
        bbox: [580, 60, 650, 940],
      },
      {
        label: "Regulatory Compliance Tax",
        amount: 9.35,
        category: "tax",
        bbox: [665, 60, 735, 940],
      },
    ],
  },
  {
    id: "subscription-bloat",
    title: "Utility & Home Bundle Statement",
    subtitle: "520 kWh • Legacy fees + auto-renewed add-ons",
    provider: "ClearHome Services",
    period: "November 2026",
    kwhUsed: 520,
    ratePerKwh: 0.21,
    regionalAvgRate: 0.15,
    totalAmount: 168.75,
    recommendedPlanName: "Unbundled Basic Electric",
    recommendedRate: 0.148,
    currency: "$",
    language: "English",
    meterSerial: "CH-118204",
    readingBasis: "actual",
    billedReadingKwh: 15890,
    demoMeterActualKwh: 15890,
    previewImageUrl: "/samples/bundle-bloat-bill.svg",
    badge: "Hidden Fees",
    lineItems: [
      {
        label: "Residential Electricity (520 kWh @ $0.21)",
        amount: 109.2,
        category: "energy",
        bbox: [390, 60, 452, 940],
      },
      {
        label: "Surge Protection Plan (Auto-Renewed)",
        amount: 24.99,
        category: "surcharge",
        disputable: true,
        note: "Recurring add-on typically unused after initial promotional year.",
        bbox: [464, 60, 526, 940],
      },
      {
        label: "Home Line Care Bundle",
        amount: 19.99,
        category: "surcharge",
        disputable: true,
        note: "Optional warranty fee eligible for immediate cancellation.",
        bbox: [538, 60, 600, 940],
      },
      {
        label: "Smart Meter Paper Statement Fee",
        amount: 5.0,
        category: "surcharge",
        disputable: true,
        note: "Remove by switching to email billing.",
        bbox: [612, 60, 674, 940],
      },
      {
        label: "Taxes & Fees",
        amount: 9.57,
        category: "tax",
        bbox: [686, 60, 748, 940],
      },
    ],
  },
];