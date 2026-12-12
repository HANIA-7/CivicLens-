import type { Metadata, Viewport } from "next";
import { Montserrat, Urbanist } from "next/font/google";
import "./globals.css";
import { TextSizeInitialiser } from "@/components/layout/text-size-initialiser";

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
    default: "CivicLens — See it. Snap it. Get it fixed.",
    template: "%s · CivicLens",
  },
  description:
    "CivicLens helps citizens report potholes, garbage, streetlights and drainage issues with a photo. An AI assistant suggests what it sees, and admins track reports to resolution. CivicLens is independent and not connected to any government office.",
};

export const viewport: Viewport = {
  themeColor: "#1F3450",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${urbanist.variable} ${montserrat.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--page)] text-[var(--body-text)] antialiased">
        <TextSizeInitialiser />
        {children}
      </body>
    </html>
  );
}
