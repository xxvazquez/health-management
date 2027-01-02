import fontkit from "@pdf-lib/fontkit";
import { LineCapStyle, LineJoinStyle, PDFDocument, popGraphicsState, pushGraphicsState, rgb, setLineJoin, type PDFFont, type PDFPage } from "pdf-lib";
import { CIRCLE, EMPTY, HEADING, PAIR, circlesOf, groupName, hasCircle, linesOf, lowerFirst, rowHeight, type PaperPage, type SheetKind } from "./sheets";
import { loadPicture, type IconNode } from "../parts/pictures";

// Draws the paper pages from sheets.ts as a PDF: black on white, thin
// rounded folder-card frames, dashed circles, Inter. Every size is in points
// with y measured down from the top of the page, as on the original sheets.

const W = 842;
const H = 595;
const ASC = 0.96875;
const CONTENT = 0.96875 + 0.2421875;

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const INK = hex("#111111");
const FRAME = hex("#555555");
const SOFT = hex("#555555");
const MUTED = hex("#666666");
const CIRCLE_INK = hex("#888888");
const CROSS_INK = hex("#bbbbbb");
const DOTTED = hex("#999999");
const BAND_FILL = hex("#f4f4f4");
const BAND_LINE = hex("#cccccc");
const WRITE_ON = hex("#777777");
const WHITE = rgb(1, 1, 1);
const DASH = [2.2, 1.6];

/** The picture of an empty row. */
export const EMPTY_ICON = "lucide:pencil";

/** Where the tab sits, like folder tabs: daily on the left, weekly in the middle, monthly and seasonal on the right. */
const TAB: Record<SheetKind, number> = { daily: 0, weekly: 0.5, monthly: 1, seasonal: 1 };

interface Fonts {
  regular: PDFFont;
  light: PDFFont;
  bold: PDFFont;
}

/** Baseline of a line of text `size` big in a line box `lineHeight` tall whose top is at `top`. */
const baseline = (top: number, size: number, lineHeight: number) => top + (lineHeight - CONTENT * size) / 2 + ASC * size;

function text(page: PDFPage, value: string, x: number, base: number, size: number, font: PDFFont, color = INK) {
  page.drawText(value, { x, y: H - base, size, font, color });
}

/** Splits text into lines no wider than `width`. */
function wrap(value: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const TEXT_WIDTH = 186;
/** Text in no more lines than there is room for. It gets a little smaller when wide letters need more, or a word is wider than a line. */
function fitted(value: string, font: PDFFont, size: number, most: number): { lines: string[]; size: number } {
  const lines = wrap(value, font, size, TEXT_WIDTH);
  if (size < 4 || (lines.length <= most && lines.every((line) => font.widthOfTextAtSize(line, size) <= TEXT_WIDTH))) return { lines, size };
  return fitted(value, font, size - 0.25, most);
}

// ---- pictures, turned into stroked paths ----

interface IconShape {
  viewBox: number;
  stroke: number;
  paths: { d: string; fill: boolean }[];
}

const num = (el: Element, name: string) => Number(el.getAttribute(name) ?? 0);

function toPath(el: Element): string | null {
  switch (el.tagName.toLowerCase()) {
    case "path":
      return el.getAttribute("d");
    case "circle": {
      const [cx, cy, r] = [num(el, "cx"), num(el, "cy"), num(el, "r")];
      return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    }
    case "ellipse": {
      const [cx, cy, rx, ry] = [num(el, "cx"), num(el, "cy"), num(el, "rx"), num(el, "ry")];
      return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
    }
    case "line":
      return `M${num(el, "x1")} ${num(el, "y1")}L${num(el, "x2")} ${num(el, "y2")}`;
    case "rect": {
      const [x, y, w, h] = [num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height")];
      const r = Math.min(Number(el.getAttribute("rx") ?? el.getAttribute("ry") ?? 0), w / 2, h / 2);
      if (!r) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
    }
    case "polyline":
    case "polygon": {
      const pts = (el.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
      if (pts.length < 4) return null;
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return el.tagName.toLowerCase() === "polygon" ? `${d}Z` : d;
    }
    default:
      return null;
  }
}

/** Rewrites a path with every number spelt out (`a.5.5 0 01-1 1` →
 * `a 0.5 0.5 0 0 1 -1 1`), which pdf-lib's path reader needs. */
export function normalisePath(d: string): string {
  const out: string[] = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g;
  let command = "";
  let index = 0;
  let i = 0;
  while (i < d.length) {
    const ch = d[i];
    if (/[\s,]/.test(ch)) {
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      command = ch;
      index = 0;
      out.push(ch);
      i++;
      continue;
    }
    // Arc flags are single digits and may run into the next number.
    if ((command === "a" || command === "A") && (index % 7 === 3 || index % 7 === 4) && (ch === "0" || ch === "1")) {
      out.push(ch);
      index++;
      i++;
      continue;
    }
    re.lastIndex = i;
    const m = re.exec(d);
    if (!m || m.index !== i || !m[2]) throw new Error(`Bad path at ${i}`);
    out.push(String(Number(m[2])));
    index++;
    i += m[2].length;
  }
  return out.join(" ");
}

const markupOf = (node: IconNode): string =>
  node
    .map(([tag, attrs, children]) => {
      const props = Object.entries(attrs)
        .filter(([k, v]) => k !== "key" && (typeof v === "string" || typeof v === "number"))
        .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${v}"`)
        .join(" ");
      return `<${tag} ${props}>${children ? markupOf(children) : ""}</${tag}>`;
    })
    .join("");

async function iconShape(key: string): Promise<IconShape | null> {
  const node = await loadPicture(key);
  if (!node) return null;
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="1.75">${markupOf(node)}</svg>`;
  const svg = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  const viewBox = Number((svg.getAttribute("viewBox") ?? "0 0 24 24").split(/\s+/)[2]) || 24;
  const stroke = Number(svg.getAttribute("stroke-width") ?? 2);
  const paths: IconShape["paths"] = [];
  for (const el of Array.from(svg.querySelectorAll("path, circle, ellipse, line, rect, polyline, polygon"))) {
    const d = toPath(el);
    const fill = el.getAttribute("fill");
    if (d) paths.push({ d: normalisePath(d), fill: !!fill && fill !== "none" });
  }
  return { viewBox, stroke, paths };
}

function drawIcon(page: PDFPage, shape: IconShape | null | undefined, x: number, top: number, size: number) {
  if (!shape) return;
  const scale = size / shape.viewBox;
  page.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
  for (const { d, fill } of shape.paths) {
    page.drawSvgPath(d, { x, y: H - top, scale, borderColor: INK, borderWidth: shape.stroke, borderLineCap: LineCapStyle.Round, ...(fill ? { color: INK } : {}) });
  }
  page.pushOperators(popGraphicsState());
}

// ---- the page ----

function circle(page: PDFPage, left: number, top: number, crossed: boolean) {
  const r = CIRCLE / 2 - 0.4;
  const cx = left + CIRCLE / 2;
  const cy = top + CIRCLE / 2;
  page.drawCircle({ x: cx, y: H - cy, size: r, borderColor: CIRCLE_INK, borderWidth: 0.6, borderDashArray: DASH });
  if (crossed) {
    const k = r * 0.7071;
    page.drawLine({ start: { x: cx - k, y: H - (cy - k) }, end: { x: cx + k, y: H - (cy + k) }, thickness: 0.6, color: CROSS_INK, dashArray: DASH });
    page.drawLine({ start: { x: cx + k, y: H - (cy - k) }, end: { x: cx - k, y: H - (cy + k) }, thickness: 0.6, color: CROSS_INK, dashArray: DASH });
  }
}

function vline(page: PDFPage, x: number, top: number, bottom: number, width: number, color = DOTTED) {
  page.drawLine({ start: { x, y: H - top }, end: { x, y: H - bottom }, thickness: width, color });
}

function hline(page: PDFPage, left: number, right: number, y: number, width: number, color: ReturnType<typeof rgb>, dashArray?: number[]) {
  page.drawLine({ start: { x: left, y: H - y }, end: { x: right, y: H - y }, thickness: width, color, ...(dashArray ? { dashArray } : {}) });
}

const centred = (page: PDFPage, value: string, centre: number, base: number, size: number, font: PDFFont, color = INK) =>
  text(page, value, centre - font.widthOfTextAtSize(value, size) / 2, base, size, font, color);

function drawPaper(doc: PDFDocument, paper: PaperPage, fonts: Fonts, icons: Map<string, IconShape | null>, isHoliday: (iso: string, group: string) => boolean) {
  const page = doc.addPage([W, H]);
  const { columns, count } = paper;

  // Frame: inset 22pt, rounded 8pt.
  const fx = 22.25;
  const fy = 34.25;
  const fw = W - 44.5;
  const fh = H - 34 - 8 - 0.5;
  page.drawSvgPath(
    `M${8} 0H${fw - 8}A8 8 0 0 1 ${fw} 8V${fh - 8}A8 8 0 0 1 ${fw - 8} ${fh}H8A8 8 0 0 1 0 ${fh - 8}V8A8 8 0 0 1 8 0Z`,
    { x: fx, y: H - fy, borderColor: FRAME, borderWidth: 0.5 },
  );

  // Tab: picture, title (the last word bold), divider, dates.
  const picture = paper.page.icon ? icons.get(paper.page.icon) : null;
  const words = paper.title.split(" ");
  const light = words.slice(0, -1).join(" ");
  const bold = words[words.length - 1];
  const titleW = (light ? fonts.light.widthOfTextAtSize(light, 13) + 0.27 * 13 : 0) + fonts.bold.widthOfTextAtSize(bold, 13);
  const moW = Math.max(fonts.bold.widthOfTextAtSize(paper.when, 8.5), paper.span ? fonts.regular.widthOfTextAtSize(paper.span, 7) : 0);
  const content = (picture ? 15 + 9 : 0) + titleW + 9 + 0.5 + 9 + moW;
  const tabW = 0.5 + 12 + content + 14 + 0.5;
  const tabX = 34 + TAB[paper.page.kind] * (W - 68 - tabW);
  const tabTop = 7;
  const tabBottom = 34.5;
  const tabShape = (w: number, h: number) => `M0 ${h}V8A8 8 0 0 1 8 0H${w - 8}A8 8 0 0 1 ${w} 8V${h}`;
  page.drawSvgPath(`${tabShape(tabW, tabBottom - tabTop)}Z`, { x: tabX, y: H - tabTop, color: WHITE });
  page.drawSvgPath(tabShape(tabW - 0.5, tabBottom - tabTop - 0.25), { x: tabX + 0.25, y: H - tabTop - 0.25, borderColor: FRAME, borderWidth: 0.5 });
  page.drawRectangle({ x: tabX + 0.5, y: H - 34.75, width: tabW - 1, height: 1, color: WHITE });

  const itemTop = 14; // the tab's 15pt-high items, centred in it
  let x = tabX + 0.5 + 12;
  if (picture) {
    drawIcon(page, picture, x, itemTop, 15);
    x += 15 + 9;
  }
  const titleBase = baseline(itemTop + 1, 13, 13);
  if (light) {
    text(page, light, x, titleBase, 13, fonts.light);
    x += fonts.light.widthOfTextAtSize(light, 13) + 0.27 * 13;
  }
  text(page, bold, x, titleBase, 13, fonts.bold);
  x += fonts.bold.widthOfTextAtSize(bold, 13) + 9;
  vline(page, x + 0.25, itemTop, itemTop + 15, 0.5, CROSS_INK);
  x += 0.5 + 9;
  if (paper.span) {
    const top = itemTop + (15 - (8.5 + 1.5 + 7)) / 2;
    text(page, paper.when, x, baseline(top, 8.5, 8.5), 8.5, fonts.bold);
    text(page, paper.span, x, baseline(top + 8.5 + 1.5, 7, 7), 7, fonts.regular, MUTED);
  } else {
    text(page, paper.when, x, baseline(itemTop + (15 - 8.5) / 2, 8.5, 8.5), 8.5, fonts.bold);
  }

  // Column heads.
  const headsX = 243.75;
  const colW = 570 / count;
  columns.forEach((c, i) => {
    const left = headsX + i * colW;
    if (c.line) vline(page, left + 0.375, 39, 61, 0.75);
    centred(page, c.small, left + colW / 2, baseline(39, 7.5, 8.25), 7.5, fonts.regular, SOFT);
    centred(page, c.bold, left + colW / 2, baseline(39 + 8.25, 8.5, 9.35), 8.5, fonts.bold);
  });
  page.drawRectangle({ x: 28.5, y: H - 61.5, width: W - 28.17 - 28.5, height: 0.5, color: INK });

  // Rows.
  const rowsX = 28.5;
  const rowsRight = W - 28.17;
  const cellsX = rowsX + 215.25;
  const cellW = (rowsRight - cellsX) / count;
  let y = 61.75;
  const rowFrame = (h: number) => {
    columns.forEach((c, i) => {
      if (c.line) vline(page, cellsX + i * cellW + 0.375, y, y + h - 0.5, 0.75);
    });
    hline(page, rowsX, rowsRight, y + h - 0.25, 0.5, DOTTED, [0.5, 0.5]);
  };
  const label = (iconShape: IconShape | null | undefined, name: string, note: string, most: { name: number; note: number }, h: number) => {
    const { lines, size } = fitted(name, fonts.regular, 10, most.name);
    const { lines: noteLines, size: noteSize } = fitted(note, fonts.regular, 7.5, most.note);
    const inner = h - 0.5;
    drawIcon(page, iconShape, rowsX, y + (inner - 15.2) / 2, 15.2);
    const block = 11.2 * lines.length + (noteLines.length ? 2 + 8.85 * noteLines.length : 0);
    let top = y + (inner - block) / 2;
    for (const line of lines) {
      text(page, line, rowsX + 26.7, baseline(top, size, 11.2), size, fonts.regular);
      top += 11.2;
    }
    top += 2;
    for (const line of noteLines) {
      text(page, line, rowsX + 26.7, baseline(top, noteSize, 8.85), noteSize, fonts.regular, SOFT);
      top += 8.85;
    }
  };

  for (const { band, rows } of paper.part) {
    if (band) {
      page.drawRectangle({ x: rowsX, y: H - (y + HEADING - 0.5), width: rowsRight - rowsX, height: HEADING - 0.5, color: BAND_FILL });
      hline(page, rowsX, rowsRight, y + HEADING - 0.25, 0.5, BAND_LINE);
      text(page, band, rowsX + 6, baseline(y + (HEADING - 0.5 - 10.5 * 1.45) / 2, 10.5, 10.5 * 1.45), 10.5, fonts.bold);
      y += HEADING;
    }
    for (const task of rows) {
      const h = rowHeight(task);
      label(task.icon ? icons.get(task.icon) : null, lowerFirst(task.name), task.note ?? "", linesOf(task), h);
      const times = circlesOf(task);
      const stack = times * CIRCLE + (times - 1) * PAIR;
      columns.forEach((c, i) => {
        const crossed = !hasCircle(task, c, i, (iso) => isHoliday(iso, groupName(task)));
        const left = cellsX + i * cellW + (cellW - CIRCLE) / 2;
        let top = y + (h - 0.5 - stack) / 2;
        for (let n = 0; n < times; n++, top += CIRCLE + PAIR) circle(page, left, top, crossed);
      });
      rowFrame(h);
      y += h;
    }
  }

  for (let n = 0; n < paper.empty; n++) {
    label(icons.get(EMPTY_ICON), "other", "", { name: 1, note: 0 }, EMPTY);
    columns.forEach((_, i) => {
      const centre = cellsX + i * cellW + cellW / 2;
      circle(page, centre - CIRCLE / 2, y + 3, false);
      hline(page, centre - 14.5, centre + 14.5, y + 3 + CIRCLE + 17 - 0.375, 0.75, WRITE_ON);
    });
    rowFrame(EMPTY);
    y += EMPTY;
  }
}

const FONTS = ["Inter-Regular.ttf", "Inter-Light.ttf", "Inter-Bold.ttf"];
const fontFile = (name: string) => `/fonts/${name}`;

/** Fetches the letters that aren't kept yet, so that the service worker keeps them. */
export async function keepFonts() {
  for (const name of FONTS) if (!(await caches.match(fontFile(name)))) await fetch(fontFile(name));
}

async function fontBytes(name: string): Promise<ArrayBuffer> {
  const response = await fetch(fontFile(name));
  if (!response.ok) throw new Error(`Font ${name}: ${response.status}`);
  return response.arrayBuffer();
}

/** The PDF for these paper pages. */
export async function buildSheetsPdf(title: string, papers: PaperPage[], isOff: (iso: string, group: string) => boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, light, bold] = await Promise.all(FONTS.map(async (f) => doc.embedFont(await fontBytes(f), { subset: false })));
  const keys = new Set<string>();
  for (const p of papers) {
    if (p.page.icon) keys.add(p.page.icon);
    if (p.empty) keys.add(EMPTY_ICON);
    for (const s of p.part) for (const t of s.rows) if (t.icon) keys.add(t.icon);
  }
  const icons = new Map<string, IconShape | null>();
  await Promise.all([...keys].map(async (k) => icons.set(k, await iconShape(k).catch(() => null))));
  for (const paper of papers) drawPaper(doc, paper, { regular, light, bold }, icons, isOff);
  doc.setTitle(title);
  return doc.save();
}
