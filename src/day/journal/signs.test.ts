import { expect, it } from "vitest";
import { bodyOf, linesOf, wordsOf } from "./signs";

const old = "# A good week\n## Saturday\nWe **finally** went _out_:\n- the lake\n- the market\n\n- [x] Water the plants\n- [ ] Find the **map**\n> Slow is fine\nSee [the path](https://example.org/a_b_c).";

it("reads what the signs of an older entry stand for", () => {
  expect(linesOf(old).map(({ kind }) => kind)).toEqual(["heading", "subheading", "text", "point", "point", "text", "ticked", "open", "quote", "text"]);
  expect(linesOf(old).at(-1)!.pieces).toEqual([{ text: "See " }, { text: "the path", href: "https://example.org/a_b_c" }, { text: "." }]);
  expect(wordsOf(old)).toBe("A good week\nSaturday\nWe finally went out:\nthe lake\nthe market\n\nWater the plants\nFind the map\nSlow is fine\nSee the path.");
});

it.each(["5 * 3 and 2 ** 3 ** 4", "I was tired\n- and happy - after the walk", "#walk and -5 outside", "snake_case_name and a_b", "[not](a link)", "1. First\n2. Second", "****", "<b>so</b>"])("leaves %j as it was typed", (body) => {
  expect(linesOf(body).every(({ kind }) => kind === "text")).toBe(true);
  expect(wordsOf(body)).toBe(body);
});

it("stores an entry as it was, and changes only the line that changed", () => {
  for (const body of [old, " two  spaces \n\n\n-  a\n* b\n", "**_so_** and _**so**_"]) expect(bodyOf(linesOf(body))).toBe(body);
  const lines = linesOf(old);
  lines[2] = { ...lines[2], pieces: [...lines[2].pieces.slice(0, -1), { text: " again" }] };
  expect(bodyOf(lines)).toBe(old.replace("_out_:", "_out_ again"));
});

it("keeps one point a point right below a sentence", () => {
  const body = bodyOf([{ kind: "text", pieces: [{ text: "Today" }], raw: "" }, { kind: "point", pieces: [{ text: "soup" }], raw: "" }]);
  expect(linesOf(body).map(({ kind }) => kind)).toEqual(["text", "point"]);
});
