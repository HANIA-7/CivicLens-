import type { Metadata, Viewport } from "next";
import { Montserrat, Urbanist } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  subsets: ["latin"],
  variable: "--font-urbanist",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CivicLens — see your city clearly",
    template: "%s · CivicLens",
  },
  description:
    "CivicLens helps citizens report potholes, garbage, streetlights and drainage issues with a photo. An AI assistant suggests what it sees, and admins track reports to resolution.",
};

export const viewport: Viewport = {
  themeColor: "#1F3450",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${urbanist.variable} ${montserrat.variable}`}>
      <body className="min-h-screen bg-[var(--off-white)] text-[var(--body-text)] antialiased">
        {children}
      </body>
    </html>
  );
}
