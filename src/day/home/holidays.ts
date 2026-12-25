// Bank holidays for any country and year, from the free service at
// date.nager.at. Only the country and year are sent. Each year is kept on
// the device, so printing also works offline.

export const HOLIDAYS = "https://date.nager.at";
const API = `${HOLIDAYS}/api/v3`;
const REFRESH = 30 * 86400000;
const KEY = "lauva-holidays";

type Saved = Record<string, { days: string[]; t: number }>;

function readSaved(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Saved) : {};
  } catch {
    return {};
  }
}

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${API}/${path}`, { referrerPolicy: "no-referrer", credentials: "omit" });
  if (!response.ok) throw new Error(`Holidays: ${response.status}`);
  return response.json();
}

/** The country's bank holidays (days off in the whole country) for these
 * years. Fails for a year that can't be loaded and was never saved. */
export async function loadHolidays(country: string, years: number[]): Promise<Set<string>> {
  const days = new Set<string>();
  if (!country) return days;
  const saved = readSaved();
  let changed = false;
  for (const year of years) {
    const key = `${country}/${year}`;
    const known = saved[key];
    if (!known || Date.now() - known.t > REFRESH) {
      try {
        const list = await getJson(`PublicHolidays/${year}/${country}`);
        if (!Array.isArray(list)) throw new Error("Holidays: no list");
        const found = list
          .filter((h) => h && h.global === true && Array.isArray(h.types) && h.types.includes("Public") && typeof h.date === "string")
          .map((h) => h.date as string);
        saved[key] = { days: found, t: Date.now() };
        changed = true;
      } catch (err) {
        if (!known) throw err;
      }
    }
    for (const d of saved[key]?.days ?? []) days.add(d);
  }
  if (changed) {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // A full or blocked storage only means looking them up again next time.
    }
  }
  return days;
}

const CODES = "AD AG AI AL AM AO AR AT AU AW AX BA BB BD BE BF BG BH BI BJ BL BM BO BQ BR BS BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GW GY HK HN HR HT HU ID IE IM IQ IS IT JE JM JP KE KH KI KM KN KR KY KZ LC LI LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MN MP MQ MR MS MT MW MX MZ NA NC NE NF NG NI NL NO NR NU NZ PA PE PF PG PH PL PM PN PR PT PW PY RO RS RU RW SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TK TN TO TR TT TV TZ UA UG US UY VA VC VE VG VI VN VU WF WS YE ZA ZM ZW";
/** Every country the service knows, by name. They stand here so that nothing is asked of it before one is chosen. */
export function holidayCountries(): { code: string; name: string }[] {
  const names = new Intl.DisplayNames("en-GB", { type: "region" });
  return CODES.split(" ")
    .map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
