"use client";

import { useEffect, useMemo, useState } from "react";
import { useDoctors } from "@/lib/useDoctors";
import { VisitsAddMenu, VisitsTab, type VisitsAddMode } from "@/components/doctors/VisitsTab";
import { DoctorsTab } from "@/components/doctors/DoctorsTab";
import { ResultsAddMenu, ResultsTab, type ResultsView } from "@/components/doctors/ResultsTab";
import { VitalsTab } from "@/components/doctors/VitalsTab";
import { readHealthLink, type VitalsView } from "@/lib/healthLinks";
import { ErrorState } from "@/components/ui/EmptyState";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { PageHeading } from "@/components/ui/PageHeading";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { DemoNotice } from "@/components/ui/DemoNotice";
import { AddMenu } from "@/components/ui/AddMenu";
import { DrillDownHeader } from "@/components/ui/DrillDownHeader";
import { HealthOverview, type HealthSection, type OverviewAddMode } from "@/components/doctors/HealthOverview";
import { useLabs } from "@/lib/useLabs";
import { useVitals } from "@/lib/useVitals";
import { usePreferences } from "@/lib/usePreferences";
import { localizeLabs } from "@/lib/labNames";
import { useDrillDown } from "@/lib/useDrillDown";
import { navTransition } from "@/lib/navTransition";

// One hue for the whole Health section — the h1 rule, the tab bar, and
// every tab's own charts / forms / add button. The tabs here aren't
// colour-coded concepts the way Log's domains are, so recolouring the
// page chrome per tab just made it feel like four separate pages.
const HEALTH_ACCENT = "var(--ui-accent)";

type MedicalTabId = HealthSection;
const SECTION_LABEL: Record<MedicalTabId, string> = {
  visits: "Visits",
  results: "Results",
  vitals: "Blood pressure and weight",
  doctors: "Doctors",
};

// Old tab ids (Appointments / Care log / Follow-ups / Specialties) all
// land on Visits now — the two-section spine that absorbed them.
const LEGACY_TAB: Record<string, MedicalTabId> = {
  appointments: "visits",
  carelog: "visits",
  followups: "visits",
  specialties: "visits",
};

function resolveTab(v: string): MedicalTabId | null {
  if (v in SECTION_LABEL) return v as MedicalTabId;
  return LEGACY_TAB[v] ?? null;
}

/** The Health page — opens on the overview (coming visits, the last blood
 * test, the year's visits); each full list — Visits, Results, Vitals,
 * Doctors — is a drill-down screen from it, or straight from a `#section`
 * link. Direct-to-Supabase. */
export default function MedicalPage() {
  const api = useDoctors();
  const rawLabs = useLabs();
  const vitals = useVitals();
  const { prefs } = usePreferences();
  const labs = useMemo(() => localizeLabs(rawLabs, prefs.labNameLanguage === "en" ? "en" : "pl"), [rawLabs, prefs.labNameLanguage]);
  const [tab, setTab] = useState<MedicalTabId | null>(null);
  const [overviewAdd, setOverviewAdd] = useState<OverviewAddMode>(null);
  const [visitsAdd, setVisitsAdd] = useState<VisitsAddMode>(null);
  const [vitalsComposing, setVitalsComposing] = useState(false);
  const [vitalsView, setVitalsView] = useState<VitalsView>("bp");
  const [resultsView, setResultsView] = useState<ResultsView>({ mode: "list" });
  // A marker tapped on the overview opens straight into its trend.
  const [resultsMarker, setResultsMarker] = useState<string | null>(null);
  // A phone detail screen (a marker, doctor or note) brings its own header.
  const [drilled, setDrilled] = useState(false);

  useEffect(() => {
    const fromHash = () => {
      const id = resolveTab(window.location.hash.replace("#", ""));
      // A deep link (`markerHref`, `vitalsHref`) opens straight into a
      // marker or the weight view, then drops its parameter.
      const link = readHealthLink(window.location.search, id);
      if (link.marker) setResultsMarker(link.marker);
      if (link.vitals) setVitalsView(link.vitals);
      if (link.search !== window.location.search) {
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${link.search}${window.location.hash}`);
      }
      if (id) setTab(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  function close() {
    setTab(null);
    setResultsView({ mode: "list" });
    setResultsMarker(null);
    setVitalsView("bp");
    setVitalsComposing(false);
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }
  useDrillDown(tab !== null, close, "/medical");

  function open(id: MedicalTabId) {
    navTransition("forward", () => setTab(id));
  }

  function openMarker(markerId: string) {
    setResultsMarker(markerId);
    open("results");
  }

  // Visits opens a visit's sheet from `?visit=` (the same link a follow-up
  // push uses), so a visit tapped on the overview goes through it too.
  function openVisit(visitId: string) {
    const params = new URLSearchParams(window.location.search);
    params.set("visit", visitId);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params}`);
    open("visits");
  }

  const addMenu =
    tab === null ? (
      <AddMenu
        accent={HEALTH_ACCENT}
        round
        options={[
          { label: "Upcoming appointment", onClick: () => setOverviewAdd("upcoming") },
          { label: "Past visit", onClick: () => setOverviewAdd("appointment") },
          { label: "Something to raise", onClick: () => setOverviewAdd("note") },
          {
            label: "Blood test results",
            onClick: () => {
              setResultsView({ mode: "batch" });
              open("results");
            },
          },
          {
            label: "Blood pressure or weight",
            onClick: () => {
              setVitalsComposing(true);
              open("vitals");
            },
          },
        ]}
      />
    ) : tab === "visits" ? (
      <VisitsAddMenu accent={HEALTH_ACCENT} onAdd={setVisitsAdd} />
    ) : tab === "results" ? (
      <ResultsAddMenu accent={HEALTH_ACCENT} onAdd={setResultsView} />
    ) : tab === "vitals" ? (
      <PrimaryAction label="Add vitals" round accent={HEALTH_ACCENT} onClick={() => setVitalsComposing(true)} />
    ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      {!drilled &&
        (tab === null ? (
          <PageHeading actions={!api.loading && !api.error ? addMenu : undefined}>Health</PageHeading>
        ) : (
          <DrillDownHeader back="Health" onBack={() => navTransition("back", close)} title={SECTION_LABEL[tab]} actions={addMenu} accent={HEALTH_ACCENT} />
        ))}

      {api.isDemo && <DemoNotice />}

      {api.error ? (
        <ErrorState what="your doctors" />
      ) : api.loading ? (
        <ListSkeleton />
      ) : (
        <>
          {tab === null && (
            <HealthOverview
              api={api}
              labs={labs}
              vitals={vitals}
              accent={HEALTH_ACCENT}
              add={overviewAdd}
              setAdd={setOverviewAdd}
              onOpen={open}
              onOpenMarker={openMarker}
              onOpenVisit={openVisit}
              onAddResults={() => {
                setResultsView({ mode: "batch" });
                open("results");
              }}
            />
          )}
          {tab === "visits" && <VisitsTab api={api} accent={HEALTH_ACCENT} add={visitsAdd} setAdd={setVisitsAdd} onDrillDown={setDrilled} />}
          {tab === "results" && <ResultsTab accent={HEALTH_ACCENT} view={resultsView} setView={setResultsView} onDrillDown={setDrilled} openMarkerId={resultsMarker} />}
          {tab === "vitals" && <VitalsTab accent={HEALTH_ACCENT} initialView={vitalsView} composing={vitalsComposing} setComposing={setVitalsComposing} />}
          {tab === "doctors" && <DoctorsTab api={api} accent={HEALTH_ACCENT} onDrillDown={setDrilled} />}
        </>
      )}
    </div>
  );
}
