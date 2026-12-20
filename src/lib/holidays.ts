// Bank holidays for any country and year, from the free service at
// date.nager.at. Only the country and year are sent. Each year is kept on
// the device, so printing also works offline.

const API = "https://date.nager.at/api/v3";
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
 * years. A year that can't be loaded and was never saved has none. */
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
        if (Array.isArray(list)) {
          const found = list
            .filter((h) => h && h.global === true && Array.isArray(h.types) && h.types.includes("Public") && typeof h.date === "string")
            .map((h) => h.date as string);
          saved[key] = { days: found, t: Date.now() };
          changed = true;
        }
      } catch (err) {
        console.warn("holidays unavailable", err);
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

let countries: { code: string; name: string }[] | null = null;

/** Every country the service knows, by name. */
export async function holidayCountries(): Promise<{ code: string; name: string }[]> {
  if (countries) return countries;
  const list = await getJson("AvailableCountries");
  if (!Array.isArray(list)) throw new Error("Holidays: no countries");
  countries = list
    .filter((c) => c && typeof c.countryCode === "string" && typeof c.name === "string")
    .map((c) => ({ code: c.countryCode as string, name: c.name as string }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return countries;
}
