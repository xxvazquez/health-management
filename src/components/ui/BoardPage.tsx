"use client";

import type { ReactNode } from "react";
import { PageHeading } from "@/components/ui/PageHeading";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";

export interface BoardPageTab {
  id: string;
  label: string;
  /** Active-segment tint. Usually one hue for the whole page. */
  accent: string;
}

interface BoardPageProps {
  title: string;
  tabs: BoardPageTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  /** Optional element under the tab bar, e.g. a `<DemoNotice />`. Rendered
   * as-is, so it can bring its own styling. */
  notice?: ReactNode;
  /** Only the board, for one that lays out its own title and tabs
   * (Journal's desktop split). The board keeps its place in the tree, so it
   * isn't remounted when this flips. */
  bare?: boolean;
  children: ReactNode;
}

/** Shared shell for the Notes page: a large title and a segmented control
 * switching the board below. */
export function BoardPage({ title, tabs, activeTab, onSelectTab, notice, bare = false, children }: BoardPageProps) {
  return (
    <div className="flex flex-col gap-4">
      {!bare && <PageHeading>{title}</PageHeading>}

      {!bare && <BoardTabs tabs={tabs} activeTab={activeTab} onSelectTab={onSelectTab} />}

      {!bare && notice}

      {children}
    </div>
  );
}

/** The segmented control switching boards. From `lg` it keeps the width of
 * Journal's list column on every board, so it never resizes when switching. */
export function BoardTabs({ tabs, activeTab, onSelectTab }: Pick<BoardPageProps, "tabs" | "activeTab" | "onSelectTab">) {
  return (
    <SegmentedTabs
      ariaLabel="Sections"
      items={tabs.map((t) => ({ id: t.id, label: t.label, accent: t.accent }))}
      activeId={activeTab}
      onSelect={onSelectTab}
      className="lg:w-80"
    />
  );
}
