"use client";

import { useMemo, useState } from "react";
import { useData } from "@/data/DataProvider";
import { downloadFile } from "@/lib/exportData";
import { Boxes } from "../parts/Boxes";
import { Word } from "../parts/Button";
import { Field, Fields } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { Hint, Quiet } from "../parts/Message";
import { savePrefs } from "../parts/preferences";
import { Sheet, useBackCloses } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { addMonths, monthName } from "../time";
import { holidayCountries, loadHolidays } from "./holidays";
import { Picture } from "../parts/pictures";
import { kindSpan, paperPages, sheetFileName, sheetPages, startsIn, type SheetKind, type SheetPage } from "./sheets";
import { sheetSettings } from "./home";
import { useHome } from "./useHome";

const KINDS: { name: string; kinds: SheetKind[] }[] = [
  { name: "Daily", kinds: ["daily"] },
  { name: "Weekly", kinds: ["weekly"] },
  { name: "Monthly and yearly", kinds: ["monthly", "seasonal"] },
];

const pictureOf = (page: SheetPage) => <Picture icon={page.icon ?? page.sections[0].rows.find((task) => task.icon)?.icon ?? null} name={page.name} />;

/** Gives the PDF to the phone's own share window, which can print it, or
 * saves it. False when the phone wants a fresh tap for that. */
async function deliver(file: File): Promise<boolean> {
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return true;
    } catch (error) {
      const { name } = error as Error;
      if (name === "AbortError") return true;
      if (name === "NotAllowedError") return false;
    }
  }
  downloadFile(file.name, file);
  return true;
}

/** The month's sheets of paper as one PDF, with the pages that are chosen. */
export function HomePrint({ today, onClose }: { today: string; onClose: () => void }) {
  const { read } = useData();
  const { change } = useChanges();
  const { tasks, settings } = useHome();
  const now = today.slice(0, 7);
  const [month, setMonth] = useState(now);
  const [half, setHalf] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState("");
  const countries = useMemo(() => holidayCountries(), []);
  /** Made, but the phone wants another tap to share it. */
  const [ready, setReady] = useState<File | null>(null);
  useBackCloses(true, () => (onClose(), true));

  const pages = useMemo(() => sheetPages(tasks), [tasks]);
  const first = `${month}-01`;
  const started = settings.started ?? first;
  const isPicked = (key: string, kind: SheetKind) => picked[key] ?? startsIn(kind, first, started);
  const chosen = pages.filter((page) => isPicked(page.key, page.kind));
  const daily = pages.filter((page) => page.kind === "daily");
  const country = settings.country ?? "";
  const off = country ? daily.map((page) => page.name).filter((name) => settings.holidaysOff?.includes(name)) : [];
  const store = (changed: (now: typeof settings) => Partial<typeof settings>) => {
    setWrong("");
    setReady(null);
    void change(async () => {
      const preferences = (await read("user_preferences"))[0];
      const now = sheetSettings(preferences);
      return [savePrefs(preferences, { homeSheets: { ...now, ...changed(now) } })];
    });
  };
  const pick = (keys: string[], on: boolean) => {
    setPicked((before) => ({ ...before, ...Object.fromEntries(keys.map((key) => [key, on])) }));
    setReady(null);
  };

  const make = async () => {
    if (busy) return;
    setBusy(true);
    setWrong("");
    try {
      let file = ready;
      if (!file) {
        const days = off.length ? await loadHolidays(country, [Number(month.slice(0, 4))]).catch(() => null) : new Set<string>();
        if (!days) {
          setWrong("Couldn’t get the bank holidays. Try again, or choose None.");
          return setBusy(false);
        }
        const { buildHomeSheetsPdf } = await import("./sheetsPdf");
        const bytes = await buildHomeSheetsPdf(paperPages(chosen, first, { started, fromHalf: half }), (day, category) => off.includes(category) && days.has(day));
        file = new File([bytes as BlobPart], sheetFileName(first, half), { type: "application/pdf" });
      }
      // The next weekly and yearly sheets follow on from the first ones printed.
      if (!settings.started && chosen.some((page) => page.kind !== "daily"))
        await change(async () => {
          const preferences = (await read("user_preferences"))[0];
          return [savePrefs(preferences, { homeSheets: { ...sheetSettings(preferences), started } })];
        });
      if (await deliver(file)) onClose();
      else setReady(file);
    } catch {
      setWrong("Couldn’t make the PDF. Try again.");
    }
    setBusy(false);
  };

  return (
    <Sheet
      title="Print"
      icon={<Icon name="print" />}
      tone="home"
      onClose={onClose}
      left={<Word onClick={onClose}>Cancel</Word>}
      right={
        <Word disabled={busy || !chosen.length} onClick={() => void make()}>
          {ready ? "Share" : busy ? "Making…" : "Make PDF"}
        </Word>
      }
    >
      {wrong && <Hint>{wrong}</Hint>}
      <Fields>
        <Field label="Month">
          <select value={month} onChange={(event) => (setMonth(event.target.value), setPicked({}), setReady(null))}>
            {Array.from({ length: 14 }, (_, i) => addMonths(now, i - 1)).map((one) => (
              <option key={one} value={one}>
                {monthName(one)}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
        <Field label="Days">
          <select value={half ? "half" : "all"} onChange={(event) => (setHalf(event.target.value === "half"), setReady(null))}>
            <option value="all">All of the month</option>
            <option value="half">From the 17th</option>
          </select>
          <Icon name="choose" size={16} />
        </Field>
        {daily.length > 0 && (
          <Field label="Bank holidays">
            <select value={country} onChange={(event) => {
                const picked = event.target.value || undefined;
                store(() => ({ country: picked }));
              }}>
              <option value="">None</option>
              {countries.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
            <Icon name="choose" size={16} />
          </Field>
        )}
      </Fields>
      {country && daily.length > 0 && (
        <Boxes
          heading="Crossed out on bank holidays"
          words={daily.map(({ name }) => name)}
          chosen={off}
          icon={(name) => pictureOf(daily.find((page) => page.name === name)!)}
          onPick={(name) => store(({ holidaysOff = [] }) => ({ holidaysOff: holidaysOff.includes(name) ? holidaysOff.filter((other) => other !== name) : [...holidaysOff, name] }))}
        />
      )}
      {pages.length === 0 && <Quiet>No home tasks to print yet.</Quiet>}
      {KINDS.map(({ name, kinds }) => {
        const some = pages.filter((page) => kinds.includes(page.kind));
        const on = some.filter((page) => isPicked(page.key, page.kind));
        const page = (key: string) => some.find((other) => other.key === key)!;
        return (
          some.length > 0 && (
            <Boxes
              key={name}
              heading={kinds[0] === "daily" ? name : `${name} · ${kindSpan(kinds[0], first, { started, fromHalf: half })}`}
              end={
                <Word onClick={() => pick(some.map(({ key }) => key), on.length < some.length)}>
                  {on.length < some.length ? "All" : "None"}
                </Word>
              }
              label={name}
              words={some.map(({ key }) => key)}
              chosen={on.map(({ key }) => key)}
              name={(key) => page(key).name}
              icon={(key) => pictureOf(page(key))}
              onPick={(key) => pick([key], !isPicked(key, page(key).kind))}
            />
          )
        );
      })}
      {pages.length > 0 && <Quiet>Print on A4, landscape, at 100%.</Quiet>}
    </Sheet>
  );
}
