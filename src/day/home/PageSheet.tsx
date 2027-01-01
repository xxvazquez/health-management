"use client";

import { useEffect, useState } from "react";
import { Field, Fields } from "../parts/Fields";
import { IconChoice } from "../parts/IconChoice";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { loadPicture, Picture } from "../parts/pictures";
import { Sheet, Tools } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { MOST_EMPTY, type PageChoice, type SheetPage } from "./sheets";
import { COMMON } from "./TaskSheet";
import { useHome } from "./useHome";

/** The picture of a printed page: the one chosen for it, or that of its first task while none is, or when there is none of that name. */
export function PagePicture({ page, size }: { page: SheetPage; size?: number }) {
  const { icon } = page;
  const [missing, setMissing] = useState<string | null>(null);
  useEffect(() => {
    if (icon) loadPicture(icon).then((node) => !node && setMissing(icon), () => undefined);
  }, [icon]);
  const chosen = icon !== missing ? icon : null;
  return <Picture icon={chosen ?? page.sections.flatMap(({ rows }) => rows).find((task) => task.icon)?.icon ?? "calendar"} name={page.name} size={size} />;
}

/** What one printed page has of its own. Every tap is saved. */
export function PageSheet({ page, onClose }: { page: SheetPage; onClose: () => void }) {
  const { list, setPage } = useHome();
  const { failed, change } = useChanges();
  const choose = (chosen: Partial<PageChoice>) => void change(async () => [await setPage(page, chosen)]);
  return (
    <Sheet title={page.name} icon={null} tone={list} onClose={onClose} left={<Tools onBack={onClose} />}>
      {failed && <NotSaved />}
      <Fields>
        <Field label="Empty rows">
          <select value={page.empty} onChange={({ target }) => choose({ empty: Number(target.value) })}>
            {Array.from({ length: MOST_EMPTY + 1 }, (_, n) => (
              <option key={n} value={n}>
                {n || "None"}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      </Fields>
      <IconChoice tone={list} common={COMMON[list]} chosen={page.icon} onPick={(icon) => choose({ icon })} />
      <Quiet>The icon stands beside the name on paper, and the empty rows below the last {list === "home" ? "task" : "routine"}.</Quiet>
    </Sheet>
  );
}
