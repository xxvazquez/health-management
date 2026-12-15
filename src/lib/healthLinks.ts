/** Links into a Health detail from elsewhere in the app. The hash picks the
 * section; a one-off query parameter picks what opens inside it, and the
 * Health page drops it once read so a reload doesn't reopen it. */

export type VitalsView = "bp" | "weight";

export function markerHref(markerId: string): string {
  return `/medical?marker=${encodeURIComponent(markerId)}#results`;
}

export function vitalsHref(view: VitalsView): string {
  return view === "weight" ? "/medical?vitals=weight#vitals" : "/medical#vitals";
}

/** The deep-link parameters meant for `section`, and `search` without them.
 * A parameter for another section is left alone. */
export function readHealthLink(search: string, section: string | null): { marker: string | null; vitals: VitalsView | null; search: string } {
  const params = new URLSearchParams(search);
  let marker: string | null = null;
  let vitals: VitalsView | null = null;
  if (section === "results" && params.has("marker")) {
    marker = params.get("marker") || null;
    params.delete("marker");
  }
  if (section === "vitals" && params.has("vitals")) {
    const v = params.get("vitals");
    vitals = v === "weight" || v === "bp" ? v : null;
    params.delete("vitals");
  }
  const query = params.toString();
  return { marker, vitals, search: query ? `?${query}` : "" };
}
