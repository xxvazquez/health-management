import { describe, expect, it } from "vitest";
import { resultDateNote } from "./LabsOverview";

const thisYear = new Date().getFullYear();
const r = (measuredOn: string) => ({ measuredOn });

describe("resultDateNote", () => {
  it("dates the latest reading without the year when it's this year", () => {
    const note = resultDateNote([r(`${thisYear}-01-04`)], "last")!;
    expect(note).toMatch(/4/);
    expect(note).not.toContain(String(thisYear));
  });

  it("keeps the year on an older reading so it can't pass for a current one", () => {
    expect(resultDateNote([r("2019-05-20")], "last")).toContain("2019");
  });

  it("dates the newest of several readings in Last mode, whatever their order", () => {
    expect(resultDateNote([r("2023-02-01"), r("2018-07-09"), r("2021-11-30")], "last")).toContain("2023");
  });

  it("spans the months an average covers", () => {
    const note = resultDateNote([r("2018-07-09"), r("2023-02-01")], "average")!;
    expect(note).toMatch(/2018.*–.*2023/);
  });

  it("gives an average of one reading, or one month, a single date", () => {
    expect(resultDateNote([r("2019-05-20")], "average")).toBe(resultDateNote([r("2019-05-20")], "last"));
    expect(resultDateNote([r("2019-05-02"), r("2019-05-20")], "average")).not.toContain("–");
  });

  it("skips missing or malformed dates instead of showing Invalid Date", () => {
    expect(resultDateNote([], "last")).toBeUndefined();
    expect(resultDateNote([r(""), r("not a date"), r("2019-13-45")], "last")).toBeUndefined();
    const note = resultDateNote([r(""), r("2019-05-20")], "average")!;
    expect(note).toContain("2019");
    expect(note).not.toMatch(/Invalid/);
  });
});
