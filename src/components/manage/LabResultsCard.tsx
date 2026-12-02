"use client";

import { useState, type FormEvent } from "react";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { ChevronIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ManageRow } from "@/components/ui/ManageRow";
import { ReorderGrip, useManageOrder } from "@/components/manage/Reorder";
import { customColorValue } from "@/components/ui/customIcons";
import { AddRow, CollapsibleManageCard, SheetAddRow, GROUP_CLS, GROUP_STYLE, GroupNote } from "@/components/manage/ManageSection";
import { useLabs } from "@/lib/useLabs";
import { MarkerForm } from "@/components/doctors/labForms";
import { FormGroup } from "@/components/ui/FormGroup";

/** Lab markers and panels behind Health → Results. All definition —
 * marker name, unit, reference + optimal ranges, panel grouping, panel
 * name/icon/colour — is edited here; the Results tab keeps only value
 * entry (a single value or a whole draw) and a slim marker quick-add. */
export function LabResultsCard({ searchQuery }: { searchQuery: string }) {
  const labs = useLabs();
  const accent = "var(--ui-accent)";
  const [addingMarker, setAddingMarker] = useState(false);
  const [editingMarkerId, setEditingMarkerId] = useState<string | null>(null);
  const [confirmingMarker, setConfirmingMarker] = useState<string | null>(null);
  const [newPanel, setNewPanel] = useState("");

  const query = searchQuery.trim().toLowerCase();
  const isSearching = query.length > 0;
  const markers = labs.markers.data;
  const panels = labs.panels.data;
  const markerMatches = (name: string) => !isSearching || name.toLowerCase().includes(query);
  const shownMarkers = markers.filter((m) => markerMatches(m.name));
  const panelOrder = useManageOrder("labPanels", panels.map((p) => p.id));
  const panelById = new Map(panels.map((p) => [p.id, p]));
  const shownPanels = panelOrder.order
    .map((id) => panelById.get(id))
    .filter((p): p is (typeof panels)[number] => !!p && (!isSearching || p.name.toLowerCase().includes(query)));

  const groups = [
    ...panels.map((p) => ({ id: p.id, name: p.name, markers: shownMarkers.filter((m) => m.panelId === p.id) })),
    { id: "", name: "No panel", markers: shownMarkers.filter((m) => !m.panelId) },
  ].filter((g) => g.markers.length > 0);

  if (isSearching && shownMarkers.length === 0 && shownPanels.length === 0) return null;

  async function addPanel(e: FormEvent) {
    e.preventDefault();
    const name = newPanel.trim();
    if (!name) return;
    setNewPanel("");
    await labs.panels.create(name).catch((err) => console.error("createLabPanel failed", err));
  }

  return (
    <CollapsibleManageCard
      title="Lab results"
      subtitle={labs.loading ? undefined : `${markers.length} marker${markers.length === 1 ? "" : "s"}${panels.length > 0 ? ` · ${panels.length} panel${panels.length === 1 ? "" : "s"}` : ""}`}
      forceOpen={isSearching}
      bare
    >
      {labs.loading ? (
        <ListSkeleton rows={3} />
      ) : labs.error ? (
        <p className="py-3 text-xs" style={{ color: "var(--status-critical)" }}>
          Couldn&apos;t load your results.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
              Panels
            </h3>
            {(shownPanels.length > 0 || !isSearching) && (
              <ul className={GROUP_CLS} style={GROUP_STYLE}>
                {shownPanels.map((p) => (
                  <ManageRow
                    key={p.id}
                    name={p.name}
                    maxLength={60}
                    rowRef={panelOrder.rowRef(p.id)}
                    lifted={panelOrder.dragging === p.id}
                    trailing={isSearching ? undefined : <ReorderGrip drag={panelOrder} id={p.id} label={p.name} />}
                    appearance={{
                      icon: p.icon,
                      color: p.color,
                      accent: customColorValue(p.color) ?? accent,
                      onIconChange: (icon) => void labs.panels.rename(p.id, { icon }),
                      onColorChange: (color) => void labs.panels.rename(p.id, { color }),
                    }}
                    onRename={(next) => void labs.panels.rename(p.id, { name: next })}
                    onDelete={() => void labs.panels.remove(p.id)}
                  />
                ))}
                {!isSearching && <AddRow value={newPanel} onChange={setNewPanel} onSubmit={addPanel} placeholder="New panel name" maxLength={60} />}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <h3 className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
              Markers
            </h3>
            {addingMarker && <MarkerForm labs={labs} accent={accent} fields="all" onSaved={() => setAddingMarker(false)} onCancel={() => setAddingMarker(false)} />}

            {groups.length === 0 ? (
              !isSearching && (
                <ul className={GROUP_CLS} style={GROUP_STYLE}>
                  <SheetAddRow label="New marker" onClick={() => setAddingMarker(true)} />
                </ul>
              )
            ) : (
              <div className="flex flex-col gap-4">
                {groups.map((g, gi) => (
                  <div key={g.id || "__none__"} className="flex flex-col gap-1.5">
                    <p className="px-4 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
                      {g.name}
                    </p>
                    <ul className={GROUP_CLS} style={GROUP_STYLE}>
                      {g.markers.map((m) => {
                        const isEditing = editingMarkerId === m.id;
                        return (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmingMarker(null);
                                setEditingMarkerId(m.id);
                              }}
                              className="flex min-h-11 py-2 w-full items-center gap-2 px-3.5 text-left"
                            >
                              <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>
                                {m.name}
                              </span>
                              {m.unit && (
                                <span className="shrink-0 text-sm" style={{ color: "var(--text-muted)" }}>
                                  {m.unit}
                                </span>
                              )}
                              <span className="shrink-0" style={{ color: "var(--text-muted)" }}>
                                <ChevronIcon dir="right" size={14} />
                              </span>
                            </button>
                            {isEditing && (
                              <MarkerForm labs={labs} accent={accent} fields="all" initial={m} onSaved={() => setEditingMarkerId(null)} onCancel={() => setEditingMarkerId(null)}>
                                <FormGroup>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmingMarker(m.id)}
                                    className="flex min-h-11 w-full items-center justify-center text-sm"
                                    style={{ color: "var(--status-critical)" }}
                                  >
                                    Delete marker
                                  </button>
                                </FormGroup>
                                {confirmingMarker === m.id && (
                                  <ConfirmDialog
                                    title={`Delete ${m.name}?`}
                                    message={
                                      m.results.length > 0
                                        ? `Its ${m.results.length} result${m.results.length === 1 ? "" : "s"} will be deleted too. This can't be undone.`
                                        : "This can't be undone."
                                    }
                                    confirmLabel="Delete"
                                    destructive
                                    onConfirm={() => {
                                      setConfirmingMarker(null);
                                      setEditingMarkerId(null);
                                      void labs.markers.remove(m.id);
                                    }}
                                    onClose={() => setConfirmingMarker(null)}
                                  />
                                )}
                              </MarkerForm>
                            )}
                          </li>
                        );
                      })}
                      {!isSearching && gi === groups.length - 1 && <SheetAddRow label="New marker" onClick={() => setAddingMarker(true)} />}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <GroupNote>Readings are entered on Health &rarr; Results.</GroupNote>
    </CollapsibleManageCard>
  );
}
