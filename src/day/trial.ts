import { openDB } from "idb";
import type { Source } from "@/data/DataProvider";
import { imitateServer } from "@/data/imitation";
import { openStore } from "@/data/store";
import { TABLE_NAMES, type Row } from "@/data/tables";
import { picturesOf } from "./parts/pictures";
import { addDays, dayOf, momentOf, weekday } from "./time";

const KEY = "lauva-day-trial";

/** What there is to eat, by group. */
const FOODS: Record<string, string[]> = {
  Fruit: ["Apple", "Banana", "Blueberries", "Grapes", "Kiwi", "Lemon", "Orange", "Pear"],
  Vegetables: ["Avocado", "Broccoli", "Carrot", "Courgette", "Garlic", "Mushrooms", "Onion", "Pepper", "Pumpkin", "Spinach", "Tomato"],
  "Grains and bread": ["Bread", "Couscous", "Oats", "Pasta", "Rice", "Sweetcorn"],
  "Beans and lentils": ["Chickpeas", "Hummus", "Lentils", "Tofu"],
  "Dairy and eggs": ["Cheese", "Eggs", "Milk", "Yoghurt"],
  "Nuts and seeds": ["Almonds", "Chia seeds", "Peanut butter", "Walnuts"],
  Fish: ["Salmon", "Tuna"],
  "Oils and sweet": ["Dark chocolate", "Honey", "Olive oil"],
};
/** What was eaten at each meal, the more often the further in front, and how much it was liked. */
const EATEN: Record<string, [string[], number?][]> = {
  Breakfast: [[["Oats", "Blueberries", "Yoghurt"], 5], [["Bread", "Eggs", "Avocado"], 4], [["Oats", "Banana", "Peanut butter"]], [["Yoghurt", "Kiwi", "Walnuts", "Honey"], 4]],
  Lunch: [[["Bread", "Hummus", "Carrot"], 4], [["Lentils", "Carrot", "Onion", "Rice"]], [["Couscous", "Chickpeas", "Pepper", "Olive oil"], 5], [["Bread", "Tuna", "Tomato"], 3]],
  Dinner: [[["Pasta", "Tomato", "Garlic", "Olive oil"], 4], [["Salmon", "Rice", "Broccoli"], 5], [["Tofu", "Mushrooms", "Rice", "Pepper"]], [["Pumpkin", "Onion", "Bread"], 3]],
  "Morning snack": [[["Apple", "Almonds"]], [["Banana"]]],
  "Afternoon snack": [[["Yoghurt"]], [["Dark chocolate", "Walnuts"], 5], [["Pear"]]],
};

/** The types of older stools by how many days ago, each list from its day on: hard at first, then uneven, then mostly normal. */
const OLDER: [number, number[][]][] = [
  [320, [[2], [1], [3], [2], [1, 2], [4], [2]]],
  [140, [[4], [2], [6], [3], [1, 2], [7], [4], [2]]],
  [0, [[4], [3], [5], [2], [4], [3], [6], [4]]],
];

/** Sample data for two years, dated back from today, so that every period of Trends can be tried. Made up, and the same on every device. */
function sample(today: string, owner: string): [string, Row][] {
  const stool = (ago: number, clock: string, bristol_scores: number[], more: Row = {}): [string, Row] => {
    const date = addDays(today, -ago);
    const logged_at = momentOf(date, clock);
    return ["stool_logs", { id: `00000000-0000-4000-8000-${String(ago).padStart(4, "0")}${clock.replace(":", "")}0000`, user_id: owner, date, logged_at, updated_at: logged_at, bristol_scores, characteristics: [], hygiene: [], symptoms: [], ...more }];
  };
  const pressure = (ago: number, clock: string, systolic: number, diastolic: number, pulse: number | null): [string, Row] => {
    const measured_at = momentOf(addDays(today, -ago), clock);
    return ["blood_pressure", { id: `00000000-0000-4000-a400-${String(ago).padStart(4, "0")}${clock.replace(":", "")}0000`, user_id: owner, measured_at, systolic, diastolic, pulse, note: null, updated_at: measured_at }];
  };
  const wrote = (ago: number, clock: string, body: string, n: number): [string, Row] => {
    const date = addDays(today, -ago);
    const created_at = momentOf(date, clock);
    return ["journal_entries", { id: `00000000-0000-4000-a500-${String(n).padStart(12, "0")}`, user_id: owner, date, title: null, body, created_at, updated_at: created_at }];
  };
  const period = (ago: number, intensity: string): [string, Row] => {
    const date = addDays(today, -ago);
    return ["period_logs", { id: `00000000-0000-4000-9000-${String(ago).padStart(12, "0")}`, user_id: owner, date, intensity, collection_methods: [], updated_at: momentOf(date, "12:00") }];
  };
  const id = (kind: string, n: number) => `00000000-0000-4000-${kind}-${String(n).padStart(12, "0")}`;
  const start = momentOf(addDays(today, -60), "12:00");
  const category = id("a000", 0);
  const exercises = ["Squat", "Bench Press", "Deadlift", "Overhead Press", "Row Machine", "Cycling"];
  const lift = (ago: number, n: number, weight_kg: number, set = 0, extras: Record<string, number> = {}): [string, Row] => {
    const date = addDays(today, -ago);
    return ["workout_logs", { id: id("b000", ago * 100 + n * 10 + set), user_id: owner, item_id: id("a000", n + 1), date, weight_kg, extras, updated_at: momentOf(date, `18:${n}${set}`) }];
  };
  const written: [number, string, string][] = [
    [1, "21:40", "Long walk by the river before it got dark. The water was higher than last week and there was nobody around.\n\nMade soup afterwards and read two chapters. I want to do this more often."],
    [2, "23:10", "# A quiet evening\nNo plans at all, and I liked it.\n\nWhat was good:\n- the last chapters of the book\n- tea by the window\n- rain on the roof"],
    [4, "08:05", "Woke up before the alarm and had breakfast by the window."],
    [4, "22:30", "The new lamp makes the corner so much nicer."],
    [6, "21:15", "Called an old friend and we laughed a lot."],
    [9, "20:50", "Train was late, so I read the whole way."],
    [13, "18:20", "Baked the bread with seeds. Less salt next time."],
    [24, "19:30", "Moved the desk to the other wall. More light in the morning."],
    [38, "09:10", "First frost on the balcony.\nA short walk to see the white roofs."],
    [47, "20:05", "Finished the blue scarf."],
    [75, "22:00", "Concert in the small hall. The second half was the best part."],
    [130, "21:20", "Swam in the lake in the evening. The water was still warm."],
  ];
  // Short ones all along, so that there are enough to put beside the mood.
  const often = ["A long walk and an early night.", "Too much work today. I missed my walk and went to bed late.", "Read by the window until the tea was cold.", "Worked from home, then a walk with my sister. We talked about the summer and the lake, and I slept well.", "Tired, but the evening was quiet."];
  for (let ago = 15; ago < 400; ago += 4) written.push([ago, "21:05", often[((ago - 15) / 4) % often.length]]);
  // Name, category, how often, times and picture.
  const tasks: [string, string, string, number, string][] = [
    ["Wash the dishes", "Kitchen", "daily", 2, "utensils"],
    ["Wipe the counter", "Kitchen", "daily", 1, "spray-can"],
    ["Make the bed", "Bedroom", "daily", 1, "bed-double"],
    ["Water the herbs", "Kitchen", "daily", 1, "sprout"],
    ["Tidy the living room", "Living room", "daily", 1, "sofa"],
    ["Take out the rubbish", "Kitchen", "weekdays", 1, "trash-2"],
    ["Clean the bathroom", "Bathroom", "weekly", 1, "bath"],
    ["Change the towels", "Bathroom", "weekly", 1, "towel-rack"],
    ["Vacuum", "Living room", "weekly", 2, "hugeicons:vacuum-cleaner"],
    ["Do the laundry", "Bathroom", "weekly", 2, "washing-machine"],
    ["Buy groceries", "Kitchen", "weekly", 1, "shopping-cart"],
    ["Change the sheets", "Bedroom", "weekly", 1, "bed-double"],
    ["Clean the fridge", "Kitchen", "monthly", 1, "refrigerator"],
    ["Wash the windows", "Living room", "quarterly", 1, "tabler:window"],
    ["Service the car", "Car", "twice-yearly", 1, "car"],
    ["Rotate the mattress", "Bedroom", "quarterly", 1, "bed-double"],
  ];
  // What one person does for themselves, on a page of the sheets with headings.
  const routines: [string, string, string, number, string][] = [
    ["Balanced breakfast", "Morning", "daily", 1, "egg-fried"],
    ["10-minute break", "Work", "weekdays", 2, "timer"],
    ["15-minute walk", "Afternoon", "daily", 1, "footprints"],
    ["Dinner by 21:00", "Night", "daily", 1, "utensils"],
    ["Night routine", "Night", "daily", 1, "moon"],
    ["Batch-cook soup", "Weekend", "weekly", 1, "soup"],
  ];
  const kept = (ago: number, n: number): [string, Row] => {
    const date = addDays(today, -ago);
    return ["home_task_entries", { id: id("d100", ago * 10 + n), user_id: owner, task_id: id("c100", n + 1), person_id: owner, month: `${date.slice(0, 7)}-01`, date, covers: "day", amount: 1, added_by: owner, created_at: momentOf(date, "21:00") }];
  };
  // What one person takes: the part of the day, how often, times and picture.
  const supplements: [string, string, string, number, string][] = [
    ["Omega-3", "Morning", "daily", 1, "fish"],
    ["Zinc", "Morning", "daily", 1, "tablets"],
    ["Calcium", "Afternoon", "daily", 2, "milk"],
    ["Magnesium", "Night", "daily", 1, "moon"],
    ["Probiotic", "Daily", "daily", 1, "pill"],
  ];
  const took = (ago: number, n: number, set = 0): [string, Row] => {
    const date = addDays(today, -ago);
    return ["home_task_entries", { id: id("d200", ago * 100 + n * 10 + set), user_id: owner, task_id: id("c300", n + 1), person_id: owner, month: `${date.slice(0, 7)}-01`, date, covers: "day", amount: 1, added_by: owner, created_at: momentOf(date, n < 2 ? "08:15" : n === 3 ? "22:10" : set ? "18:40" : "13:30") }];
  };
  const did = (ago: number, n: number, who: "me" | "partner" | "both", set = 0): [string, Row] => {
    const date = addDays(today, -ago);
    return ["home_task_entries", { id: id("d000", ago * 1000 + n * 10 + set), user_id: owner, task_id: id("c000", n + 1), person_id: who === "me" ? owner : who === "both" ? null : who, month: `${date.slice(0, 7)}-01`, date, covers: "day", amount: 1, added_by: owner, created_at: momentOf(date, "20:00") }];
  };
  const home = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13].flatMap((ago, i) => [
    did(ago, 0, "me"),
    did(ago, 0, i % 3 ? "partner" : "me", 1),
    did(ago, 1, i % 2 ? "partner" : "me"),
    did(ago, 2, i % 4 ? "me" : "both"),
    ...(i % 2 ? [did(ago, 3, "partner")] : []),
    ...(i % 4 === 1 ? [did(ago, 6 + (i % 5), "both"), did(ago, 8, "partner")] : []),
  ]).concat([did(15, 11, "me"), did(80, 15, "both")], [...Array(60).keys()].flatMap((i) => {
    // Earlier months, for Trends.
    const ago = 17 + i * 3;
    return [did(ago, 0, i % 5 < 2 ? "me" : "partner"), did(ago, 2, i % 3 ? "me" : "both"), ...(i % 2 ? [did(ago, 6, i % 7 < 4 ? "partner" : "me"), did(ago, 9, "both")] : []), ...(i % 10 ? [] : [did(ago, 12, "me")])];
  }));
  // Two people writing to each other: who, how many days ago, when and what, in one conversation after the other.
  const PARTNER = "partner";
  const talk = (n: number, category: string, subject: string, said: [string, number, string, string, Row?][], more: Row = {}): [string, Row][] =>
    said.map(([who, ago, clock, body, own], i) => {
      const at = momentOf(addDays(today, -ago), clock);
      const root = i === 0;
      const last = said[said.length - 1];
      return ["notes", { id: id("9100", n * 100 + i), user_id: owner, sender_id: who, recipient_id: who === owner ? PARTNER : owner, thread_root_id: root ? null : id("9100", n * 100), category, subject: root ? subject : null, body, created_at: at, last_message_at: momentOf(addDays(today, -last[1]), last[2]), sender_read_at: null, recipient_read_at: null, sender_favourited: false, recipient_favourited: false, reply_to_id: null, sender_tapback: null, recipient_tapback: null, ...own, ...(root && more) }];
    });
  const read = (ago: number, clock: string) => ({ sender_read_at: momentOf(addDays(today, -ago), clock), recipient_read_at: momentOf(addDays(today, -ago), clock) });
  const messages = [
    ...talk(1, "appreciation", "Dinner last night", [[PARTNER, 1, "22:05", "Thank you for cooking again. It really meant a lot after the day I had."]]),
    ...talk(2, "question", "Sunday with your parents", [
      [owner, 2, "18:02", "Are we still going on Sunday?"],
      [PARTNER, 2, "18:40", "Yes, they expect us at two."],
      [owner, 2, "18:41", "Shall we bring a cake?", { recipient_tapback: "heart" }],
      [PARTNER, 1, "09:12", "The lemon one, please. My mum still talks about it.", { reply_to_id: id("9100", 202) }],
    ], read(2, "18:45")),
    ...talk(3, "reminder", "Bins", [
      [owner, 3, "19:10", "They go out tonight, not tomorrow. The day changed this week."],
      [PARTNER, 3, "19:25", "Got it, thanks!", { recipient_tapback: "like" }],
      [owner, 3, "19:31", "Take the cardboard too, please."],
    ], read(3, "19:40")),
    ...talk(4, "note", "Spare keys", [[PARTNER, 13, "08:30", "They are in the blue bowl, behind the plant."]], { ...read(13, "09:00"), sender_favourited: true, recipient_favourited: true }),
    ...talk(5, "note", "Gym in January", [[owner, 17, "20:15", "Classes move to Tuesday and Thursday evenings."]], read(16, "07:50")),
    ...talk(6, "question", "Plumber", [[PARTNER, 28, "11:05", "Can you be home on Friday between 9 and 11?"], [owner, 28, "11:30", "Yes, I work from home."]], read(28, "11:42")),
  ];
  // Each symptom with its group and how many of 30 days it comes up on.
  const symptoms: [string, string, number][] = [
    ["Headache", "Head", 5],
    ["Dizziness", "Head", 2],
    ["Bloating", "Digestion", 9],
    ["Nausea", "Digestion", 3],
    ["Heartburn", "Digestion", 2],
    ["Fatigue", "Energy", 11],
    ["Sleepiness", "Energy", 4],
    ["Back pain", "Muscles and joints", 6],
    ["Neck tension", "Muscles and joints", 7],
    ["Dry mouth", "Throat and mouth", 1],
    ["Sadness", "Mind", 3],
    ["Anxiety", "Mind", 4],
  ];
  const foods = Object.values(FOODS).flat();
  const foodId = (name: string) => id("a600", foods.indexOf(name));
  // Not every meal of every day was recorded.
  const meals = Array.from({ length: 180 }, (_, i) => i + 1).flatMap((ago) => {
    const date = addDays(today, -ago);
    return Object.entries(EATEN).flatMap(([meal_tag, all], n): [string, Row][] => {
      const turn = (ago * ago * 3 + ago * (n + 5) * 7) % 101;
      if (turn > (n < 3 ? 78 : 40)) return [];
      const [eaten, rating] = all[Math.floor((turn * turn) / 79) % all.length];
      const at = momentOf(date, ["08:10", "13:05", "19:30", "10:40", "16:20"][n]);
      return [...eaten.map((name, i): [string, Row] => ["food_logs", { id: id("b600", ago * 100 + n * 10 + i), user_id: owner, item_id: foodId(name), date, meal_tag, value: 1, product_id: null, updated_at: at }]), ...(rating ? [["meals", { user_id: owner, date, meal_tag, rating, note: null, updated_at: at }] as [string, Row]] : [])];
    });
  });
  const symptomGroups = [...new Set(symptoms.map(([, group]) => group))];
  return [
    ...symptomGroups.map((name, n): [string, Row] => ["categories", { id: id("a200", n), user_id: owner, item_type: "symptom", name }]),
    ...symptoms.map(([name, group], n): [string, Row] => ["symptom_items", { id: id("a300", n), user_id: owner, name, category_id: id("a200", symptomGroups.indexOf(group)), is_archived: false, updated_at: start }]),
    ...Array.from({ length: 400 }, (_, i) => i + 1).flatMap((ago) => {
      const date = addDays(today, -ago);
      return symptoms.flatMap(([, , often], n): [string, Row][] => ((ago * ago * 7 + ago * (n + 3) * 11 + n * 31) % 101) / 101 < often / 30 ? [["symptom_logs", { id: id("b300", ago * 100 + n), user_id: owner, item_id: id("a300", n), date, value: null, updated_at: momentOf(date, "20:00") }]] : []);
    }),
    ["user_preferences", { user_id: owner, prefs: { feelingGroups: { [id("a200", symptomGroups.indexOf("Mind"))]: true, [id("a200", 50)]: "scale" }, oneOffs: id("a200", 51) }, updated_at: start }],
    ["categories", { id: id("a200", 50), user_id: owner, item_type: "symptom", name: "Sliders (1–5)" }],
    ["symptom_items", { id: id("a300", 50), user_id: owner, name: "Focus", category_id: id("a200", 50), is_archived: false, updated_at: start }],
    // What happened now and then, each with its day and a note.
    ["categories", { id: id("a200", 51), user_id: owner, item_type: "symptom", name: "One-offs (by date)" }],
    ...([["Nosebleed", 0, "Stopped after ten minutes."], ["Itchy rash on the arm", 24, "After gardening. Gone the next day."], ["Stiff jaw", 131, ""], ["Ringing in the ear", 395, "Left side, after the concert."]] as const).flatMap(([name, ago, content], n): [string, Row][] => {
      const [item_id, date, updated_at] = [id("a300", 60 + n), addDays(today, -ago), start];
      return [["symptom_items", { id: item_id, user_id: owner, name, category_id: id("a200", 51), is_archived: false, updated_at }], ["symptom_logs", { id: id("b302", n), user_id: owner, item_id, date, value: null, updated_at }], ...(content ? [["symptom_diary", { id: id("b303", n), user_id: owner, item_id, date, title: null, content, updated_at }] as [string, Row]] : [])];
    }),
    ["symptom_diary", { id: id("b303", 9), user_id: owner, item_id: id("a300", 0), date: addDays(today, -52), title: null, content: "Came after a short night.", updated_at: start }],
    // How each day felt, from 1 to 5, with a day without an answer now and then.
    ...Array.from({ length: 400 }, (_, i) => i + 1).flatMap((ago): [string, Row][] => {
      const date = addDays(today, -ago);
      if (ago !== 1 && (ago * 7) % 10 > 6) return [];
      const near = (middle: number, n: number) => Math.min(5, Math.max(1, middle + [0, 1, 0, -1, 0, -2, 1][(ago * n) % 7]));
      return [["symptom_logs", { id: id("b301", ago), user_id: owner, item_id: id("a300", 50), date, value: near(3, 4), updated_at: momentOf(date, "20:10") }], ["checkins", { user_id: owner, date, mood: near(4, 3), energy: near(3, 5), overwhelm: near(2, 2), ...(ago === 1 && { symptoms_note: "Back pain after a long drive, gone by the evening.", note: "Calm day, early to bed." }), updated_at: momentOf(date, "20:10") }]];
    }),
    ...Object.keys(FOODS).map((name, n): [string, Row] => ["categories", { id: id("a601", n), user_id: owner, item_type: "food", name }]),
    ...Object.values(FOODS).flatMap((all, n) => all.map((name): [string, Row] => ["food_items", { id: foodId(name), user_id: owner, name, category_id: id("a601", n), is_archived: false, updated_at: start }])),
    ...meals,
    // A day on which food was recorded without saying at which meal.
    ...["Apple", "Bread", "Cheese"].map((name, n): [string, Row] => ["food_logs", { id: id("b601", n), user_id: owner, item_id: foodId(name), date: addDays(today, -3), meal_tag: null, value: 1, product_id: null, updated_at: start }]),
    ...written.map(([ago, clock, body], n) => wrote(ago, clock, body, n)),
    // Twice on some days: mostly normal, sometimes high in the evening or low in the morning.
    ...[1, 2, 4, 5, 8, 11, 12, 15, 19, 23, 26, 30, 34, 41, 48, 56, 63, 71, 80, 92].flatMap((ago, i) => [pressure(ago, "08:20", 104 + ((i * 7) % 17) - (i % 5 === 3 ? 24 : 0), 66 + ((i * 5) % 9) - (i % 5 === 3 ? 10 : 0), i % 3 ? null : 62 + (i % 7)), ...(i % 2 ? [] : [pressure(ago, "20:45", 116 + ((i * 5) % 13) + (i % 4 ? 0 : 14), 71 + ((i * 3) % 8) + (i % 4 ? 0 : 10), null)])]),
    ...messages,
    ["partner_links", { id: id("e000", 0), user_id: owner, user_a_id: owner, user_b_id: "partner" }],
    ["home_settings", { owner_id: owner, user_id: owner, prefs: { started: addDays(today, -60) }, created_at: start, updated_at: start }],
    ["home_sheet_pages", { id: id("c200", 1), owner_id: owner, user_id: owner, kind: "weekly", name: "Kitchen", icon: picturesOf(["cooking-pot"])[0], write_in: 1, updated_at: start }],
    ...tasks.map(([name, room, repeat, per_period, icon], n): [string, Row] => ["home_tasks", { id: id("c000", n + 1), user_id: owner, name, category: room, is_shared: true, repeat, per_period, ...(name === "Change the sheets" && { every: 2, starts_on: today }), ...(name === "Rotate the mattress" && { remind_from: today }), sort_order: n, is_archived: false, note: "", days: [], page: "", section: "", icon: picturesOf([icon])[0], print_only: false, updated_at: start }]),
    ...home,
    ...routines.map(([name, section, repeat, per_period, icon], n): [string, Row] => ["home_tasks", { id: id("c100", n + 1), user_id: owner, name, category: "My routines", is_shared: false, repeat, per_period, sort_order: n, is_archived: false, note: "", days: [], page: "", section, icon: picturesOf([icon])[0], print_only: false, updated_at: start }]),
    ...Array.from({ length: 200 }, (_, i) => i + 1).flatMap((ago) => {
      const day = weekday(addDays(today, -ago));
      const by = (n: number, part: number) => ((ago * ago * 7 + ago * (n + 3)) % 101) / 101 < part;
      // Breakfast is skipped on Sundays, walks became more, dinner comes and goes, and the soup is for Saturdays.
      return [...(day < 6 && by(0, 0.9) ? [0] : []), ...(day < 5 && ago < 60 && by(1, 0.75) ? [1] : []), ...(by(2, 0.85 - ago / 320) ? [2] : []), ...(by(3, 0.55) ? [3] : []), ...(by(4, 0.85) ? [4] : []), ...(day === 5 && by(5, 0.7) ? [5] : [])].map((n) => kept(ago, n));
    }),
    ...supplements.map(([name, category, repeat, per_period, icon], n): [string, Row] => ["home_tasks", { id: id("c300", n + 1), user_id: owner, name, category, is_shared: false, is_supplement: true, repeat, per_period, sort_order: n, is_archived: false, note: "", days: [], page: "", section: "", icon: picturesOf([icon])[0], print_only: false, updated_at: start }]),
    ...Array.from({ length: 120 }, (_, i) => i + 1).flatMap((ago) => supplements.flatMap(([, , , most], n) => Array.from({ length: most }, (_, set) => set).filter((set) => (ago * ago * 5 + ago * (n + 2) * 3 + set * 37) % 101 < 82 - n * 6).map((set) => took(ago, n, set)))),
    ["categories", { id: id("a100", 0), user_id: owner, item_type: "habit", name: "Daily" }],
    ...["Read", "Stretch"].map((name, n): [string, Row] => ["habit_items", { id: id("e100", n + 1), user_id: owner, name, category_id: id("a100", 0), is_archived: false, updated_at: start }]),
    ...Array.from({ length: 30 }, (_, i): [string, Row] => ["habit_logs", { id: id("f100", i + 1), user_id: owner, item_id: id("e100", (i % 2) + 1), date: addDays(today, -90 - i), value: 1, updated_at: start }]),
    ["categories", { id: category, user_id: owner, item_type: "workout", name: "Strength Training" }],
    ...exercises.map((name, n): [string, Row] => ["workout_items", { id: id("a000", n + 1), user_id: owner, name, category_id: category, unit: { "Row Machine": "minutes", Cycling: "km" }[name] ?? "kg", extra_units: name === "Cycling" ? ["minutes"] : [], is_archived: false, updated_at: start }]),
    ...[2, 5, 9, 12, 16, 19].flatMap((ago, i) => [lift(ago, 0, 60 - i * 2.5), ...(i ? [] : [lift(ago, 0, 62.5, 1)]), i % 2 ? lift(ago, 2, 80 - i * 2.5) : lift(ago, 1, 42.5 - i * 1.25), ...(i % 3 ? [] : [lift(ago, 4, 15)])]),
    // Not every ride has its time.
    ...Array.from({ length: 24 }, (_, i) => 3 + i * 7).map((ago, i) => lift(ago, 5, 12 - Math.floor(i / 3), 0, i % 5 === 3 ? {} : { minutes: 44 - i + (i % 2) * 3 })),
    // Older weeks, for Trends.
    ...Array.from({ length: 100 }, (_, i) => 26 + i * 7).flatMap((ago, i) => [...(i % 7 === 4 ? [] : [lift(ago, 0, Math.max(47.5 - Math.floor(i / 3) * 1.25, 25) + (i % 2) * 1.25)]), lift(ago + 2, 2, Math.max(67.5 - Math.floor(i / 2) * 1.25, 30)), ...(i % 2 ? [] : [lift(ago + 1, 1, 37.5 + (i % 3) * 2.5), lift(ago + 1, 4, Math.max(14 - Math.floor(i / 6), 5))])]),
    ...Array.from({ length: 340 }, (_, i) => 43 + i * 2)
      // Two weeks away, without a record.
      .filter((ago) => ago < 200 || ago > 216)
      .map((ago, i) => {
        const types = OLDER.find(([from]) => ago > from)![1];
        const more: Row = { ...(i % 9 === 0 && { symptoms: ["Incomplete evacuation"] }), ...(i % 14 === 3 && { symptoms: ["Urgency"] }), ...(i % 11 === 5 && { characteristics: ["Straining"] }), ...(i % 2 && { time_on_toilet_minutes: [5, 10, 5, 15, 20][i % 5] }) };
        // Harder in the two weeks before a period.
        const before = (ago - 13) % 28;
        const harder = before > 0 && before < 13;
        return stool(ago, i % 3 ? "08:40" : "17:25", [...new Set(types[i % types.length].map((type) => (harder ? Math.max(1, type - 1) : type)))], more);
      }),
    stool(1, "08:10", [4], { size: "Medium", color: "Brown" }),
    stool(2, "07:45", [1, 2], { symptoms: ["Incomplete evacuation"], characteristics: ["Straining"], time_on_toilet_minutes: 15, amount: "4–6 pellets" }),
    stool(3, "09:20", [3], {}),
    stool(4, "19:05", [6], { symptoms: ["Urgency", "Mucus"], hygiene: ["Dirty", "Water and soap"] }),
    stool(5, "08:30", [4], { floatation: "Partially Floats", note: "After breakfast" }),
    stool(6, "10:15", [2], { amount: "3 pieces" }),
    stool(41, "09:05", [1, 6], { symptoms: ["Abdominal cramps"] }),
    stool(120, "08:15", [1], { symptoms: ["Bleeding"] }),
    ...[8, 9, 11, 12, 14, 15, 17, 20, 22, 23, 25, 28, 30, 33, 36, 39].map((ago, i) => stool(ago, i % 3 ? "08:40" : "17:25", [[4], [3], [2, 3], [5], [7], [1]][i % 6])),
    ...["Light", "Medium", "Heavy", "Medium", "Light"].flatMap((intensity, i) => Array.from({ length: 26 }, (_, cycle) => period(13 + cycle * 28 - i, intensity))),
  ];
}

/** Each day has an owner of its own, and so has each version of the sample data, so a new day or a change to the data begins with new records. */
function ownerOn(day: string) {
  let mark = 0;
  for (const letter of JSON.stringify(sample(day, ""))) mark = (mark * 31 + letter.charCodeAt(0)) | 0;
  return `trial ${day} ${mark >>> 0}`;
}
/** Takes the records of all other owners off the device. */
async function clearOthers(owner: string) {
  const db = await openDB(KEY);
  const tx = db.transaction(["records", "counters"], "readwrite");
  await tx.objectStore("records").delete(IDBKeyRange.upperBound([owner], true));
  await tx.objectStore("records").delete(IDBKeyRange.lowerBound([owner, []], true));
  await tx.objectStore("counters").delete(IDBKeyRange.bound("arrived trial ", `arrived ${owner}`, false, true));
  await tx.objectStore("counters").delete(IDBKeyRange.bound(`arrived ${owner}~`, "arrived trial ~"));
  await tx.done;
  db.close();
}

/** Day with sample data and an imitated database, both kept in this
 * browser only. It reaches nothing outside it. */
export async function openTrial(): Promise<Source> {
  const today = dayOf(new Date());
  const owner = ownerOn(today);
  const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { owner?: string; rows: [string, Row][] } | null;
  const far = imitateServer(() => window.localStorage.setItem(KEY, JSON.stringify({ owner, rows: TABLE_NAMES.flatMap((table) => far.rows(table).map((row) => [table, row])) })));
  for (const [table, row] of kept?.owner === owner ? kept.rows : sample(today, owner)) far.put(table as (typeof TABLE_NAMES)[number], row);
  const follow = () => (far.state.down = !navigator.onLine);
  follow();
  window.addEventListener("online", follow, true);
  window.addEventListener("offline", follow, true);
  // Every window imitates the database for itself, and all of them share the records on the device.
  window.addEventListener("storage", ({ key, newValue }) => {
    const other = key === KEY && newValue ? (JSON.parse(newValue) as { owner: string; rows: [(typeof TABLE_NAMES)[number], Row][] }) : null;
    if (other?.owner !== owner) return;
    for (const table of TABLE_NAMES) for (const row of far.rows(table)) far.drop(table, row);
    for (const [table, row] of other.rows) far.put(table, row);
  });
  const store = await openStore(KEY);
  await clearOthers(owner).catch(() => undefined);
  return { store, server: far.server, owner, example: true };
}
