import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Bengali } from "next/font/google";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PlateBeam v2 — Table QR Ordering & Live Service Ledger",
  description:
    "Table-bound QR onboarding, live waiter dispatch, kitchen progression, and Cash/POS/Digital bill settlement.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${notoSansBengali.variable}`}
    >
      <body className="min-h-screen bg-[#FAF7F2] text-[#1E1916] antialiased">
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
