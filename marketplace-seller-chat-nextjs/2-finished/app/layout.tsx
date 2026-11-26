import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Suspense } from "react";

import { ChatWidgetSlot } from "@/components/chat/ChatWidgetSlot";
import { SiteHeader } from "@/components/SiteHeader";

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
  title: "Marketplace · Next.js",
  description: "Marketplace sample built with Next.js",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteHeader />
        {children}
        {/* The chat widget reads the session cookie: it renders per request, and the root
            layout keeps it (and its connection) mounted while the user moves between pages. */}
        <Suspense fallback={null}>
          <ChatWidgetSlot />
        </Suspense>
      </body>
    </html>
  );
}
