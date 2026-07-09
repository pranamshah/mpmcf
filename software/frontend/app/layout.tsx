import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Adaptive Traffic Signal Dashboard",
  description: "Live dashboard and analytics for the adaptive traffic signal system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        <nav className="border-b border-slate-800 px-6 py-4">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <span className="text-sm font-semibold tracking-wide text-slate-200">
              Adaptive Traffic Signal
            </span>
            <div className="flex gap-4 text-sm">
              <Link href="/" className="text-slate-300 hover:text-white">
                Live
              </Link>
              <Link href="/analytics" className="text-slate-300 hover:text-white">
                Analytics
              </Link>
            </div>
          </div>
        </nav>
        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
