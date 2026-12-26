import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { supabaseUrl } from "@/lib/supabase/client";
import { FieldZoom } from "./FieldZoom";
import { ServiceWorker } from "./ServiceWorker";
import { HOLIDAYS } from "@/day/home/holidays";

// The page may only load its own files, talk to its own Supabase project and
// look up bank holidays.
// Next puts scripts into the page itself, different ones in every build, so
// those have to be allowed. Development needs eval too. GitHub Pages can't
// send this as a header, so it is a tag.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self'${supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : ""} ${HOLIDAYS}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// The letters of the whole app, the same on every device. The Polish ones and others with accents of
// their own are in a second file, loaded only where one stands.
const bodyFont = localFont({ src: "./Inter.woff2", variable: "--font-body", weight: "100 900", adjustFontFallback: false });
const moreLetters = localFont({
  src: "./Inter-more.woff2",
  variable: "--font-more",
  weight: "100 900",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

export const metadata: Metadata = {
  title: "Lauva",
  description: "A personal health tracker for the phone.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Lauva" },
  icons: { icon: "/icon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#ececec",
  // The smallest scale is set, or a pinch could shrink the page. A pinch can always make it larger:
  // `FieldZoom` sets the largest only where that stops nothing but the zoom on a field.
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  // Lets the page run under the notch and the home bar, and know how tall they are.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${moreLetters.variable}`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
      </head>
      <body>
        {children}
        <ServiceWorker />
        <FieldZoom />
      </body>
    </html>
  );
}
