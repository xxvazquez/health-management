"use client";

import { CollapsibleManageCard, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { useSetAppearance } from "@/components/ThemeManager";
import { useThemePref, useLightPalette, useDarkPalette, PALETTE_INFO, LIGHT_PALETTES, DARK_PALETTES, type LightPalette, type DarkPalette } from "@/lib/theme";

/** One palette choice: a swatch (page ground + accent dot), its name, and a
 * check on the active one. */
function PaletteRow<T extends string>({ id, active, onClick }: { id: T; active: boolean; onClick: () => void }) {
  const info = PALETTE_INFO[id as LightPalette | DarkPalette];
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="flex min-h-11 w-full items-center gap-3 px-3.5 text-left">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
        style={{ background: info.bg, borderColor: "var(--border-hairline)" }}
      >
        <span className="h-3 w-3 rounded-full" style={{ background: info.accent }} />
      </span>
      <span className="flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
        {info.name}
      </span>
      {active && (
        <span aria-hidden="true" className="text-sm font-semibold" style={{ color: "var(--ui-accent)" }}>
          ✓
        </span>
      )}
    </button>
  );
}

const THEME_LABEL = { light: "Light", dark: "Dark", system: "System" } as const;

/** Light / Dark / System, plus which ground palette each mode uses — synced
 * to the account (see ThemeManager). The palette lists show every option
 * regardless of which mode is currently active, since System can resolve to
 * either. */
export function AppearanceCard() {
  const pref = useThemePref();
  const lightPalette = useLightPalette();
  const darkPalette = useDarkPalette();
  const { setTheme, setLight, setDark } = useSetAppearance();
  return (
    <CollapsibleManageCard title="Appearance" subtitle={THEME_LABEL[pref]} bare>
      <SegmentedTabs
        ariaLabel="Theme"
        activeId={pref}
        onSelect={setTheme}
        items={[
          { id: "light", label: "Light" },
          { id: "dark", label: "Dark" },
          { id: "system", label: "System" },
        ]}
      />
      <GroupNote>Light, dark, or match your device.</GroupNote>
      <div className="mt-3 flex flex-col gap-1.5">
        <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
          Light palette
        </h3>
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          {LIGHT_PALETTES.map((id) => (
            <PaletteRow key={id} id={id} active={id === lightPalette} onClick={() => setLight(id)} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-1.5">
        <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
          Dark palette
        </h3>
        <div className={GROUP_CLS} style={GROUP_STYLE}>
          {DARK_PALETTES.map((id) => (
            <PaletteRow key={id} id={id} active={id === darkPalette} onClick={() => setDark(id)} />
          ))}
        </div>
      </div>
    </CollapsibleManageCard>
  );
}
