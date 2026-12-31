"use client";

import { useMemo, useState, type ReactNode } from "react";
import { keep } from "../copy";
import { Things } from "../parts/Things";
import { Word } from "../parts/Button";
import { Field, Fields } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { Hint, Quiet } from "../parts/Message";
import { Sheet } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { NO_CONNECTION, sameWord } from "../parts/words";
import { addMonths, menuMonth } from "../time";
import { holidayCountries, loadHolidays } from "./holidays";
import { Picture } from "../parts/pictures";
import { kindSpan, paperPages, sheetFileName, sheetPages, type SheetKind, type SheetPage } from "./sheets";
import type { ListSettings } from "./home";
import { loadPrinter } from "./printer";
import { useHome } from "./useHome";

const KINDS: { name: string; kinds: SheetKind[] }[] = [
  { name: "Daily", kinds: ["daily"] },
  { name: "Weekly", kinds: ["weekly"] },
  { name: "Monthly and yearly", kinds: ["monthly", "seasonal"] },
];

const pictureOf = (page: SheetPage) => <Picture icon={page.sections[0].rows.find((task) => task.icon)?.icon ?? "calendar"} name={page.name} />;

/** The month's sheets of paper as one PDF, with the pages that are chosen. */
export function HomePrint({ today, onClose }: { today: string; onClose: () => void }) {
  const { change } = useChanges();
  const { list, words, tasks, settings, set } = useHome();
  const now = today.slice(0, 7);
  const [month, setMonth] = useState(now);
  const [half, setHalf] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<ReactNode>(null);
  const countries = useMemo(() => holidayCountries(), []);
  /** Made, but not shared or saved yet. */
  const [ready, setReady] = useState<File | null>(null);

  const pages = useMemo(() => sheetPages(tasks), [tasks]);
  const first = `${month}-01`;
  const started = settings.started ?? first;
  /** Every page, until one is left out. */
  const isPicked = (key: string) => picked[key] ?? true;
  const chosen = pages.filter((page) => isPicked(page.key));
  const daily = pages.filter((page) => page.kind === "daily");
  const country = settings.country ?? "";
  const off = country ? daily.map((page) => page.name).filter((name) => settings.holidaysOff?.some((other) => sameWord(other, name))) : [];
  const store = (changed: (now: ListSettings) => Partial<ListSettings>) => {
    setWrong(null);
    setReady(null);
    void change(async () => [await set(changed)]);
  };
  const pick = (key: string, on: boolean) => {
    setPicked((before) => ({ ...before, [key]: on }));
    setReady(null);
  };

  const make = async () => {
    if (busy) return;
    setBusy(true);
    setWrong(null);
    try {
      let file = ready;
      if (!file) {
        const days = off.length ? await loadHolidays(country, [Number(month.slice(0, 4))]).catch(() => null) : new Set<string>();
        if (!days) {
          setWrong("Couldn’t get the bank holidays. Try again, or choose None.");
          return setBusy(false);
        }
        const printer = await loadPrinter().catch(() => null);
        if (!printer) {
          setWrong(
            navigator.onLine ? (
              <>
                Lauva has to load again to print. <Word onClick={() => window.location.reload()}>Load again</Word>
              </>
            ) : (
              NO_CONNECTION
            ),
          );
          return setBusy(false);
        }
        const bytes = await printer.buildSheetsPdf(words.file, paperPages(chosen, first, { started, fromHalf: half }), (day, category) => off.includes(category) && days.has(day));
        file = new File([bytes as BlobPart], sheetFileName(words.file, first, half), { type: "application/pdf" });
      }
      // The next weekly and yearly sheets follow on from the first ones printed.
      if (!settings.started && chosen.some((page) => page.kind !== "daily"))
        await change(async () => [await set(() => ({ started }))]);
      if (await keep(file)) onClose();
      else setReady(file);
    } catch {
      setWrong(navigator.onLine ? "Couldn’t make the PDF. Try again." : NO_CONNECTION);
    }
    setBusy(false);
  };

  return (
    <Sheet
      title="Print"
      icon={<Icon name="print" />}
      tone={list}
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
                {menuMonth(one, now)}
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
                const picked = event.target.value;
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
        <Things
          beside
          heading="Crossed out on bank holidays"
          words={daily.map(({ name }) => name)}
          chosen={off}
          icon={(name) => pictureOf(daily.find((page) => page.name === name)!)}
          onPick={(name) => store(({ holidaysOff = [] }) => ({ holidaysOff: off.includes(name) ? holidaysOff.filter((other) => !sameWord(other, name)) : [...holidaysOff, name] }))}
        />
      )}
      {pages.length === 0 && <Quiet>No {words.many} to print yet.</Quiet>}
      {KINDS.map(({ name, kinds }) => {
        const some = pages.filter((page) => kinds.includes(page.kind));
        const on = some.filter((page) => isPicked(page.key));
        const page = (key: string) => some.find((other) => other.key === key)!;
        return (
          some.length > 0 && (
            <Things
              key={name}
              beside
              heading={name}
              keep={`print ${name}`}
              end={kinds[0] !== "daily" && <small>{kindSpan(kinds[0], first, { started, fromHalf: half })}</small>}
              words={some.map(({ key }) => key)}
              chosen={on.map(({ key }) => key)}
              name={(key) => page(key).name}
              icon={(key) => pictureOf(page(key))}
              onPick={(key) => pick(key, !isPicked(key))}
            />
          )
        );
      })}
      {pages.length > 0 && <Quiet>Print on A4, landscape, at 100%.</Quiet>}
    </Sheet>
  );
}
