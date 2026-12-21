"use client";

import Link from "next/link";
import { SectionHeader } from "@/components/ui/ListSection";
import { SIDEBAR_LINK_CLS, SidebarItem, SidebarLabel } from "@/components/ui/SidebarItem";
import { SectionTile } from "@/components/manage/ManageSection";

export type SettingsGroup = { title: string; labels: string[] };
export type SettingsLink = { label: string; href: string; group: string };

/**
 * Settings' own navigation on desktop, beside Lauva's sidebar: every section
 * as an icon + name row under its group, as wide as the longest name.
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
  return (
    <div className="sticky top-4 shrink-0 self-start">
      <nav aria-label="Settings" className="flex max-h-[calc(100dvh-2rem)] w-max flex-col gap-4 overflow-y-auto pt-3 pb-2 [scrollbar-width:none]">
        {groups.map((group) => (
          <div key={group.title} className="flex flex-col gap-1.5">
            <SectionHeader as="h2" className="px-2">
              {group.title}
            </SectionHeader>
            <div className="flex flex-col gap-0.5">
              {group.labels.map((label) => (
                <SidebarItem key={label} label={label} icon={<SectionTile title={label} />} active={label === selected} onClick={() => onSelect(label)} />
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
    </div>
  );
}
