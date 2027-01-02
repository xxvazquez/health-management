import { expect, it } from "vitest";
import { leftOut, levelOf, newFrom, readCopied, wrongIn, type Copied } from "./pressure";

const copied = (upper: [string, string][], lower: [string, string][]) => ["Lauva blood pressure 1", "systolic times", ...upper.map(([time]) => time), "systolic values", ...upper.map(([, value]) => value), "diastolic times", ...lower.map(([time]) => time), "diastolic values", ...lower.map(([, value]) => value), "end"].join("\n");
const read = (text: string) => {
  const result = readCopied(text);
  if (typeof result === "string") throw new Error(result);
  return result;
};

it.each([
  [89, 60, "low"],
  [90, 59, "low"],
  [90, 60, "normal"],
  [129, 79, "normal"],
  [130, 70, "high"],
  [120, 80, "high"],
  [135, 55, "high"],
  [85, 82, "high"],
])("calls %i/%i %s", (systolic, diastolic, level) => expect(levelOf({ systolic, diastolic })).toBe(level));

it("joins the two numbers of a reading by their time, and says which can't be", () => {
  const winter = "2026-12-20T08:30:10+01:00";
  const summer = "2026-07-01T21:05:00+02:00";
  const twice = "2026-07-02T09:00:00+02:00";
  const result = read(copied([[summer, "118"], [twice, "121"], [twice, "124"], [winter, "131,6"], ["2026-12-21T08:00:00+01:00", "120"], ["2026-12-22T08:00:00+01:00", "20"]], [[summer, "78.40000000000001"], [twice, "71"], [twice, "74"], [winter, "80"], ["2026-12-22T08:00:00+01:00", "70"]]));
  expect(result).toEqual({
    readings: [
      { measured_at: "2026-07-01T19:05:00.000Z", systolic: 118, diastolic: 78 },
      { measured_at: "2026-07-02T07:00:00.000Z", systolic: 121, diastolic: 71 },
      { measured_at: "2026-07-02T07:00:00.000Z", systolic: 124, diastolic: 74 },
      { measured_at: "2026-12-20T07:30:10.000Z", systolic: 132, diastolic: 80 },
    ],
    single: 1,
    odd: 1,
  });
});

it("never joins numbers when one of several at the same time is missing", () => {
  const time = "2026-07-02T09:00:00+02:00";
  expect(read(copied([[time, "121"], [time, "124"]], [[time, "71"]]))).toEqual({ readings: [], single: 2, odd: 0 });
});

it("reads nothing that is cut off or from elsewhere", () => {
  const whole = copied([["2026-07-01T21:05:00+02:00", "118"]], [["2026-07-01T21:05:00+02:00", "78"]]);
  expect(readCopied(whole.replace("\nend", ""))).toContain("Not all of it");
  expect(readCopied(whole.replace("\n118", ""))).toContain("Not all of it");
  expect(readCopied("Milk, eggs")).toContain("isn’t from Health");
  expect(readCopied("")).toContain("isn’t from Health");
});

it("finds only what isn't there yet, also after a change here", async () => {
  const one: Copied = { measured_at: "2026-07-01T19:05:10.000Z", systolic: 118, diastolic: 78 };
  const two: Copied = { measured_at: "2026-07-02T19:05:00.000Z", systolic: 121, diastolic: 71 };
  const first = await newFrom([one, two, two], [], "me");
  expect(first).toHaveLength(2);
  expect(first[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(await newFrom([one, two], [{ ...first[0], systolic: 128, measured_at: "2026-07-01T18:00:00Z" }], "me")).toEqual([first[1]]);
  // Typed by hand here as well.
  expect(await newFrom([one], [{ id: "x", measured_at: "2026-07-01T19:05:00+00:00", systolic: 118, diastolic: 78 }], "me")).toEqual([]);
  expect((await newFrom([one], [], "partner"))[0].id).not.toBe(first[0].id);
});

it("says what is wrong with a number, and what isn't saved", () => {
  const typed = { systolic: "118", diastolic: "76", pulse: "" };
  expect(wrongIn(typed)).toEqual({});
  expect(wrongIn({ ...typed, systolic: "30" })).toEqual({ systolic: "It has to be from 40 to 300." });
  expect(wrongIn({ ...typed, diastolic: "118", pulse: "5" })).toEqual({ diastolic: "It has to be lower than systolic.", pulse: "It has to be from 20 to 300." });
  expect(leftOut(35, 1, 0)).toBe("35 are already in Lauva. 1 reading has only one number and can’t be saved.");
});
