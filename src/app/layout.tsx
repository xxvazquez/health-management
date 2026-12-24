import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

// Scoped to what the app actually loads/calls: same-origin assets, the
// Supabase project (REST + Edge Functions), Google's OAuth/Drive APIs (My
// Drive), date.nager.at (bank holidays for the Home sheets) and Google Identity Services' script (loaded at runtime, not
// bundled). script-src needs 'unsafe-inline': the App Router injects each
// page's RSC payload as an inline `self.__next_f.push(...)` script whose
// content differs per page and per build, so a static export (no server to
// mint a per-request nonce) can't pin it by hash or nonce. The other
// directives still do real work even so — connect-src/img-src/form-action
// keep an injected script from exfiltrating data or hijacking a form to
// anywhere but these origins. Delivered via <meta> rather than a response
// header because GitHub Pages serves static files with no way to set
// custom HTTP headers — frame-ancestors/sandbox are meta-ineffective per
// spec, so clickjacking defense isn't covered here. Dev mode adds
// 'unsafe-eval', which React's dev build needs; production never gets it.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://*.supabase.co https://www.googleapis.com https://accounts.google.com https://oauth2.googleapis.com https://date.nager.at",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Inter is the fallback for non-Apple platforms (Apple devices render the
// system face, SF Pro — see --font-app in globals.css). Not preloaded, so
// Apple visitors never fetch it.
const bodyFont = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Lauva",
  description:
    "A personal health tracker: food, symptoms, supplements, habits, stool, workouts, cycle and coffee.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lauva",
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  // A single tag the pre-paint script and ThemeManager keep in step with the
  // resolved theme (an in-app Dark choice under an OS Light setting still
  // needs the browser chrome dark, which a media-query tag can't do).
  themeColor: "#f4f6f8",
  // maximumScale/minimumScale pin the zoom range to exactly 1, which is
  // what stops WebKit's own zoom-on-focus for a sub-16px input — see
  // globals.css — so every input can keep its own component-level
  // font-size instead of every one being bumped to 16px on mobile.
  // userScalable is intentionally left at its default (true): explicitly
  // disabling it (`user-scalable=no`) is a known trigger for Chrome on
  // Android to break touch scrolling entirely in standalone/installed-PWA
  // display mode, not just block pinch-zoom. With userScalable left on,
  // minimumScale is required too — maximumScale: 1 alone only caps zooming
  // in, so a pinch-out could still shrink the whole page below 1x, which
  // reads as the page "moving weird" rather than holding still like an app.
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  // Installed on the iOS home screen the app runs edge to edge, so the
  // bottom tab bar, top bar and drawer pad themselves off the notch and
  // home indicator with env(safe-area-inset-*). Without cover those insets
  // are always 0 and the tab bar labels sit under the home indicator.
  viewportFit: "cover",
};

/** Only the document itself: the earlier screens and Day each bring their own. */
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${bodyFont.variable} h-full antialiased`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
      </head>
      <body>{children}</body>
    </html>
  );
}
