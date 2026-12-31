import type { Metadata } from "next";
import { Geist, Geist_Mono, Heebo } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "WattWise.AI — Self-Verifying Electricity Bill & Meter Auditor",
  description:
    "Audit English & Hebrew (RTL) electricity bills with NVIDIA Nemotron 3.5 Super VL on Nebius Token Factory, cross-check your physical electric meter, benchmark live rates with Tavily, and draft bilingual dispute emails.",
  keywords: [
    "electricity bill auditor",
    "utility bill checker",
    "electric meter cross-check",
    "Hebrew electricity bill",
    "Israel Electric Corp",
    "Nemotron 3.5 Super VL",
    "Nebius AI",
    "WattWise.AI",
  ],
  openGraph: {
    title: "WattWise.AI — Self-Verifying Electricity Bill & Meter Auditor",
    description:
      "Stop overpaying on electricity. Visual evidence bounding boxes, physical meter cross-check, trained ML anomaly scoring, live Tavily rates, and bilingual EN/HE dispute emails.",
    type: "website",
    siteName: "WattWise.AI",
  },
  twitter: {
    card: "summary_large_image",
    title: "WattWise.AI — Free AI Electricity Bill & Meter Auditor",
    description:
      "Upload a PDF/photo of your English or Hebrew electricity bill + optional meter photo for a verified audit and ready-to-send dispute email.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${heebo.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
