import { todayLocalISODate } from "@/lib/aggregations/common";
import { addMonths } from "@/lib/aggregations/home";
import { BOTH, type HomeCount, type HomeEntry, type HomeRepeat, type HomeTask } from "@/lib/supabase/homeTasks";

export const DEMO_ME = "demo-me";
export const DEMO_PARTNER = "demo-partner";

const TASKS: [name: string, category: string, shared: boolean, repeat: HomeRepeat, perPeriod: number][] = [
  ["Take out the dishwasher", "Kitchen", true, "daily", 2],
  ["Put in the dishwasher", "Kitchen", true, "daily", 2],
  ["Clean the kitchen countertops", "Kitchen", true, "daily", 2],
  ["Vacuum or sweep the kitchen", "Kitchen", true, "daily", 2],
  ["Take out the rubbish", "Kitchen", true, "daily", 1],
  ["Make the bed", "Home", true, "daily", 1],
  ["Hoover thoroughly", "Home", true, "weekly", 1],
  ["Mop the floors", "Home", true, "weekly", 1],
  ["Water the plants", "Home", true, "weekly", 1],
  ["Clean the toilet", "Bathroom", true, "weekly", 1],
  ["Clean the shower", "Bathroom", true, "weekly", 1],
  ["Wash the bed sheets", "Laundry", true, "weekly", 1],
  ["Wash the towels", "Laundry", true, "weekly", 1],
  ["Floss", "Night routine", false, "daily", 1],
  ["Wash face", "Night routine", false, "daily", 1],
  ["Apply face cream", "Night routine", false, "daily", 1],
  ["Drink enough water", "Body", false, "daily", 1],
  ["Go for a 15-minute walk", "Body", false, "daily", 1],
  ["Stretch", "Body", false, "daily", 1],
  ["Add protein to every meal", "Body", false, "daily", 1],
];

/** A steady split per task (share done by "you"), so the demo stats tell a
 * story: the dishwasher mostly falls to the partner, the bed to you. */
const MY_SHARE = [0.35, 0.4, 0.55, 0.2, 0.5, 0.8, 0.3, 0.6, 0.9, 0.5, 0.4, 0.5, 0.6];

export function buildDemoHomeTasks(): HomeTask[] {
  return TASKS.map(([name, category, shared, repeat, perPeriod], i) => ({
    id: `demo-home-${i}`,
    ownerId: DEMO_ME,
    name,
    category,
    shared,
    repeat,
    perPeriod,
    sortOrder: i,
    archived: false,
  }));
}

/** The last three months of counts, the current one in progress. */
function buildDemoHomeCounts(): HomeCount[] {
  const today = todayLocalISODate();
  const thisMonth = today.slice(0, 7);
  const dayOfMonth = Number(today.slice(8, 10));
  const counts: HomeCount[] = [];
  TASKS.forEach(([, , shared, repeat, perPeriod], i) => {
    if (i === 4) return;
    for (let back = 2; back >= 0; back--) {
      const month = addMonths(thisMonth, -back);
      const days = back === 0 ? dayOfMonth : 30;
      const possible = (repeat === "weekly" ? days / 7 : days) * perPeriod;
      const step = repeat === "daily" && perPeriod > 1 ? 2 : 1;
      const done = Math.round(possible * (0.45 + ((i * 7 + back * 3) % 5) * 0.08) * step) / step;
      if (shared) {
        const mine = Math.round(done * (MY_SHARE[i] ?? 0.5) * step) / step;
        counts.push({ taskId: `demo-home-${i}`, personId: DEMO_ME, month, count: mine });
        counts.push({ taskId: `demo-home-${i}`, personId: DEMO_PARTNER, month, count: done - mine });
        // Opening up the flat on a weekend: done together a couple of times.
        if (i === 5) counts.push({ taskId: `demo-home-${i}`, personId: BOTH, month, count: 2 });
      } else {
        counts.push({ taskId: `demo-home-${i}`, personId: DEMO_ME, month, count: i === TASKS.length - 1 ? Math.round(done / 4) : done });
      }
    }
  });
  return counts;
}

/** The demo counts split into weekly batches, the way they'd be logged from
 * a sticker sheet: a few entries a month, some added by the partner. */
export function buildDemoHomeEntries(): HomeEntry[] {
  const today = todayLocalISODate();
  const entries: HomeEntry[] = [];
  buildDemoHomeCounts().forEach((c, n) => {
    const lastDay = c.month === today.slice(0, 7) ? Math.max(1, Number(today.slice(8, 10)) - 1) : 28;
    const batches = Math.max(1, Math.min(Math.ceil(c.count / 3), Math.ceil(lastDay / 7)));
    let left = c.count;
    for (let b = 0; b < batches; b++) {
      const amount = b === batches - 1 ? left : Math.floor(c.count / batches);
      left -= amount;
      const day = Math.min(lastDay, Math.round(((b + 1) * lastDay) / batches));
      const addedBy = c.personId === DEMO_PARTNER && (n + b) % 2 === 0 ? DEMO_PARTNER : DEMO_ME;
      entries.push({
        id: `demo-home-entry-${n}-${b}`,
        taskId: c.taskId,
        personId: c.personId,
        month: c.month,
        amount,
        addedBy,
        createdAt: `${c.month}-${String(day).padStart(2, "0")}T${String(19 + (n % 4)).padStart(2, "0")}:${String((n * 7) % 60).padStart(2, "0")}:00`,
      });
    }
  });
  return entries;
}
