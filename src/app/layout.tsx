import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import { DataProvider } from "@/lib/DataContext";
import { VisibleDomainsProvider } from "@/lib/visibleDomains";
import { AuthProvider } from "@/lib/supabase/AuthContext";
import { Nav } from "@/components/Nav";
import { BottomNav } from "@/components/BottomNav";
import { ContentContainer } from "@/components/ContentContainer";
import { AuthBanner } from "@/components/auth/AuthBanner";
import { FloatingSyncStatus } from "@/components/SyncStatus";
import { StorageErrorBanner } from "@/components/StorageErrorBanner";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { PushNotificationsAutoEnable } from "@/components/PushNotificationsAutoEnable";
import { AppLoadingSplash } from "@/components/AppLoadingSplash";
import { AppFooter } from "@/components/AppFooter";
import { SoftKeyboardFlag } from "@/lib/useSoftKeyboard";
import { ThemeManager } from "@/components/ThemeManager";
import { MobileMenuProvider } from "@/components/MobileMenuProvider";

// Runs before first paint: resolves the stored appearance choice (light/
// dark/system, plus each mode's own ground palette) and stamps `data-theme`
// + `data-palette` on <html> so there's no flash of the wrong look. Kept in
// step with `applyThemePref` in src/lib/theme.ts.
const THEME_INIT = `try{var v=localStorage.getItem("lauva-theme");var d=v==="dark"||(v!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";var lp=localStorage.getItem("lauva-palette-light");var dp=localStorage.getItem("lauva-palette-dark");var p=d?(dp==="d2"||dp==="d4"?dp:"d1"):(lp==="l1"||lp==="l4"||lp==="l5"?lp:"l3");if(p==="l3"||p==="d1"){delete document.documentElement.dataset.palette;}else{document.documentElement.dataset.palette=p;}var bg={l1:"#f6faf9",l3:"#f4f6f8",l4:"#f7f5fb",l5:"#ffffff",d1:"#12161b",d2:"#181613",d4:"#15161c"}[p];var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute("content",bg);}catch(e){}`;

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
    icon: "/icon.svg",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${bodyFont.variable} h-full antialiased`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
      </head>
      <body className="min-h-full flex flex-col lg:flex-row">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        <RegisterServiceWorker />
        <AuthProvider>
          <ThemeManager />
          <PushNotificationsAutoEnable />
          <AppLoadingSplash />
          <DataProvider>
            <VisibleDomainsProvider>
              <MobileMenuProvider>
                <Nav />
                {/* No mobile top bar (its trigger lives in each screen's
                    title row) — so `<main>` itself clears the notch. */}
                <main className="flex min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)] lg:pt-0">
                  <AuthBanner />
                  <StorageErrorBanner />
                  {/* pb-24 on mobile clears the fixed BottomNav so the
                      last list row is never tucked under it; desktop has
                      no fixed nav and drops back to pb-10. */}
                  <div data-tab-bar-clearance className="px-4 pt-5 pb-24 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-10">
                    <ContentContainer>
                      {children}
                      <AppFooter />
                    </ContentContainer>
                  </div>
                  <FloatingSyncStatus />
                  <BottomNav />
                  <SoftKeyboardFlag />
                </main>
              </MobileMenuProvider>
            </VisibleDomainsProvider>
          </DataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
