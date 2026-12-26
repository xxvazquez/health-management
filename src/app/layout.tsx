import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Montserrat_Alternates } from "next/font/google";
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

// For phones without Apple's own letters. Not loaded ahead, so an iPhone never fetches it.
const bodyFont = Inter({ variable: "--font-body", subsets: ["latin"], preload: false });

// The letters of the logo, for titles. Every phone needs them, so they load ahead.
const titleFont = Montserrat_Alternates({ variable: "--font-title", weight: "400", subsets: ["latin", "latin-ext"] });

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
    <html lang="en" className={`${bodyFont.variable} ${titleFont.variable}`}>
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
