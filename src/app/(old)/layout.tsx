import type { ReactNode } from "react";
import "../globals.css";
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

/** Everything the earlier screens share. Day doesn't load any of it. */
export default function EarlierLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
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
    </div>
  );
}
