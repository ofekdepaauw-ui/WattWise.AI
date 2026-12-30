export interface BillLineItem {
  label: string;
  amount: number;
  category: "energy" | "delivery" | "surcharge" | "tax";
  disputable?: boolean;
  note?: string;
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
  lineItems: BillLineItem[];
}

export const SAMPLE_BILLS: SampleBill[] = [
  {
    id: "residential-overcharge",
    title: "Home Electric Bill (Overcharged)",
    subtitle: "842 kWh • Hidden riders + above-market rate",
    provider: "MetroGrid Energy Co.",
    period: "November 2026",
    kwhUsed: 842,
    ratePerKwh: 0.24,
    regionalAvgRate: 0.16,
    totalAmount: 248.4,
    recommendedPlanName: "Fixed Green 12 (Competitive Tier)",
    recommendedRate: 0.155,
    lineItems: [
      { label: "Base Energy Supply (842 kWh @ $0.24)", amount: 202.08, category: "energy" },
      { label: "Grid Stabilization Rider", amount: 18.5, category: "surcharge", disputable: true, note: "Optional third-party rider rarely disclosed clearly on renewal." },
      { label: "Transmission Recovery Fee", amount: 14.2, category: "delivery", disputable: true, note: "Often duplicated with base delivery charge." },
      { label: "Account Maintenance Charge", amount: 6.95, category: "surcharge", disputable: true, note: "Waivable on paperless autopay plans." },
      { label: "State & Local Tax", amount: 6.67, category: "tax" },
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
    lineItems: [
      { label: "Peak-Hour Energy (410 kWh @ $0.36)", amount: 147.6, category: "energy" },
      { label: "Off-Peak Energy (280 kWh @ $0.19)", amount: 53.2, category: "energy" },
      { label: "Peak Demand Capacity Fee", amount: 21.0, category: "surcharge", disputable: true, note: "Triggered by a single evening spike; avoidable on a flat tariff." },
      { label: "Regulatory Compliance Tax", amount: 9.35, category: "tax" },
    ],
  },
  {
    id: "subscription-bloat",
    title: "Utility & Home Bundle Statement",
    subtitle: "Legacy fees + auto-renewed add-ons",
    provider: "ClearHome Services",
    period: "November 2026",
    kwhUsed: 520,
    ratePerKwh: 0.21,
    regionalAvgRate: 0.15,
    totalAmount: 168.75,
    recommendedPlanName: "Unbundled Basic Electric",
    recommendedRate: 0.148,
    lineItems: [
      { label: "Residential Electricity (520 kWh @ $0.21)", amount: 109.2, category: "energy" },
      { label: "Surge Protection Plan (Auto-Renewed)", amount: 24.99, category: "surcharge", disputable: true, note: "Recurring add-on typically unused after initial promotional year." },
      { label: "Home Line Care Bundle", amount: 19.99, category: "surcharge", disputable: true, note: "Optional warranty fee eligible for immediate cancellation." },
      { label: "Smart Meter Paper Statement Fee", amount: 5.0, category: "surcharge", disputable: true, note: "Remove by switching to email billing." },
      { label: "Taxes & Fees", amount: 9.57, category: "tax" },
    ],
  },
];