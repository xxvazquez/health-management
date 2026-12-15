import { describe, expect, it } from "vitest";
import { markerHref, readHealthLink, vitalsHref } from "./healthLinks";

const parts = (href: string) => {
  const url = new URL(href, "https://lauva.test");
  return { search: url.search, section: url.hash.slice(1) };
};

describe("health deep links", () => {
  it("opens the weight view from its link and drops the parameter", () => {
    const { search, section } = parts(vitalsHref("weight"));
    expect(section).toBe("vitals");
    expect(readHealthLink(search, section)).toEqual({ marker: null, vitals: "weight", search: "" });
  });

  it("leaves blood pressure as the plain Vitals link", () => {
    const { search, section } = parts(vitalsHref("bp"));
    expect(section).toBe("vitals");
    expect(readHealthLink(search, section)).toEqual({ marker: null, vitals: null, search: "" });
  });

  it("opens a marker from its link", () => {
    const { search, section } = parts(markerHref("a b/1"));
    expect(readHealthLink(search, section)).toEqual({ marker: "a b/1", vitals: null, search: "" });
  });

  it("only reads the parameter meant for the section, keeping the rest", () => {
    expect(readHealthLink("?vitals=weight&visit=v1", "results")).toEqual({ marker: null, vitals: null, search: "?vitals=weight&visit=v1" });
    expect(readHealthLink("?vitals=weight&visit=v1", "vitals")).toEqual({ marker: null, vitals: "weight", search: "?visit=v1" });
  });

  it("ignores an unknown vitals view", () => {
    expect(readHealthLink("?vitals=pulse", "vitals")).toEqual({ marker: null, vitals: null, search: "" });
  });
});
