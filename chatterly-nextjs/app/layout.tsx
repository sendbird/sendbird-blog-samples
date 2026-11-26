import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Chatterly",
  description:
    "Chatterly: one-to-one and group chats with read receipts, typing indicators, voice messages, and reactions.",
  applicationName: "Chatterly",
};

// Phones: the page fills the screen edge to edge, and the layout shrinks when the on-screen keyboard
// opens, so the message input stays visible. The browser bar takes the green of Chatterly's headers
// (--chatterly-header in app/globals.css; a meta tag can't read CSS variables, so the values are here).
// source: node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-viewport.md ("themeColor", "With media attribute")
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0e6b52" },
    { media: "(prefers-color-scheme: dark)", color: "#16503f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full">{children}</body>
    </html>
  );
}
