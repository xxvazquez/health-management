"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import clsx from "clsx";
import { SidebarIcon } from "@/components/ui/icons";
import { SectionHeader } from "@/components/ui/ListSection";
import { SIDEBAR_LINK_CLS, SidebarItem, SidebarLabel } from "@/components/ui/SidebarItem";
import { SectionTile } from "@/components/manage/ManageSection";

export type SettingsGroup = { title: string; labels: string[] };
export type SettingsLink = { label: string; href: string; group: string };

/** Expanded or collapsed, kept for the session in memory: the same on every
 * Settings page and after leaving and coming back, never stored. */
let expanded = false;
const listeners = new Set<() => void>();
function setExpanded(next: boolean) {
  expanded = next;
  listeners.forEach((l) => l());
}
function useExpanded(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => expanded,
    () => false,
  );
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * Settings' own navigation on desktop, beside Lauva's sidebar: an icon rail
 * by default, every section's labels one click away. Expanded, it sits in the
 * layout where there's room (from 1360px) and opens as a drawer over the
 * content below that.
 */
export function SettingsRail({
  groups,
  links,
  selected,
  onSelect,
}: {
  groups: SettingsGroup[];
  links: SettingsLink[];
  selected: string | null;
  onSelect: (label: string) => void;
}) {
  const open = useExpanded();
  const roomy = useMediaQuery("(min-width: 85rem)");
  const drawer = open && !roomy;

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggle = (
    <button
      type="button"
      onClick={() => setExpanded(!open)}
      aria-expanded={open}
      aria-controls="settings-rail"
      aria-label={open ? "Collapse the settings list" : "Expand the settings list"}
      title={open ? "Collapse" : "Expand"}
      className="control-surface flex size-9 shrink-0 items-center justify-center rounded-control"
      style={{ color: "var(--text-secondary)" }}
    >
      <SidebarIcon size={17} />
    </button>
  );

  const full = (
    <nav id="settings-rail" aria-label="Settings" className="flex flex-col gap-4">
      <div className="flex h-10 items-center justify-between gap-2 pl-2">
        <SectionHeader as="h2">Settings</SectionHeader>
        {toggle}
      </div>
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1.5">
          <SectionHeader as="h3" className="px-2">
            {group.title}
          </SectionHeader>
          <div className="flex flex-col gap-0.5">
            {group.labels.map((label) => (
              <SidebarItem
                key={label}
                label={label}
                icon={<SectionTile title={label} />}
                active={label === selected}
                onClick={() => {
                  onSelect(label);
                  if (drawer) setExpanded(false);
                }}
              />
            ))}
            {links
              .filter((link) => link.group === group.title)
              .map((link) => (
                <Link key={link.href} href={link.href} className={SIDEBAR_LINK_CLS} style={{ color: "var(--text-primary)" }}>
                  <SectionTile title={link.label} />
                  <SidebarLabel label={link.label} />
                </Link>
              ))}
          </div>
        </div>
      ))}
    </nav>
  );

  const compact = (
    <nav id={open ? undefined : "settings-rail"} aria-label="Settings" className="flex flex-col items-center">
      <div className="mb-2 flex h-10 items-center">{toggle}</div>
      {groups.map((group, i) => (
        <div key={group.title} className={clsx("flex flex-col items-center gap-0.5", i > 0 && "mt-2 w-8 border-t pt-2")} style={i > 0 ? { borderColor: "var(--border-hairline)" } : undefined}>
          {group.labels.map((label) => (
            <RailButton key={label} label={label} active={label === selected} onClick={() => onSelect(label)} />
          ))}
          {links
            .filter((link) => link.group === group.title)
            .map((link) => (
              <Link key={link.href} href={link.href} aria-label={link.label} className={RAIL_BUTTON_CLS}>
                <SectionTile title={link.label} />
                <RailTip label={link.label} />
              </Link>
            ))}
        </div>
      ))}
    </nav>
  );

  return (
    <div className={clsx("sticky top-4 z-30 shrink-0 self-start", open && roomy ? "w-56" : "w-11")}>
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto pb-2 [scrollbar-width:none]" style={open && roomy ? undefined : { overflow: "visible" }}>
        {open && roomy ? full : compact}
      </div>
      {drawer && (
        <>
          <div className="fixed inset-0 z-30" style={{ background: "color-mix(in oklab, var(--text-primary) 8%, transparent)" }} aria-hidden="true" onClick={() => setExpanded(false)} />
          <div className="menu-surface absolute top-0 -left-2 z-40 max-h-[calc(100dvh-2rem)] w-60 overflow-y-auto rounded-menu p-2 pb-3">{full}</div>
        </>
      )}
    </div>
  );
}

const RAIL_BUTTON_CLS =
  "group relative flex size-11 items-center justify-center rounded-control transition-colors hover:bg-[color-mix(in_oklab,var(--text-primary)_5%,transparent)] pointer-fine:size-10";

function RailButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-current={active ? "page" : undefined} className={clsx(RAIL_BUTTON_CLS, active && "control-surface")}>
      <SectionTile title={label} filled={active} />
      <RailTip label={label} />
    </button>
  );
}

/** The name beside a collapsed rail icon, on hover or keyboard focus. */
function RailTip({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-full z-20 ml-2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
      style={{ background: "var(--text-primary)", color: "var(--page-backdrop)" }}
    >
      {label}
    </span>
  );
}
