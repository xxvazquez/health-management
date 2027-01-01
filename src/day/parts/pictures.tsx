"use client";

import { createElement, useEffect, useState, type ComponentType } from "react";
import { Drawing, LINE } from "./Drawing";
import { Icon } from "./icons";
import { MORE } from "./morePictures";

/** The shapes of a picture, as Lucide keeps them, on a square of 24. */
export type IconNode = [string, Record<string, string | number>, IconNode?][];

/** A task keeps the name of its Lucide picture after this. One of another set has that set there. */
const PREFIX = "lucide:";
const SET = /^[a-z-]+:/;
const keyOf = (name: string) => (SET.test(name) ? name : PREFIX + name);
/** A short name without it, and the Lucide picture for it. */
const SHORT: Record<string, string> = {
  square: "square", heart: "heart", home: "house", gift: "gift", travel: "send", cart: "shopping-cart", book: "book-open", star: "star", sparkle: "sparkles", tag: "tag", shirt: "shirt", tools: "wrench", leaf: "leaf", mug: "coffee", camera: "camera", music: "music", pill: "pill", flask: "flask-conical", clipboard: "clipboard-list",
  calendar: "calendar", bell: "bell", clock: "clock", drop: "droplet", activity: "activity", dumbbell: "dumbbell", bed: "bed", car: "car", sun: "sun", moon: "moon", key: "key", bag: "shopping-bag", eye: "eye", bottle: "milk", folder: "folder", flag: "flag", bookmark: "bookmark", sprout: "sprout", apple: "apple",
  bean: "bean", grain: "wheat", milk: "milk", carton: "milk", meat: "beef", fish: "fish", nut: "nut", oil: "droplet", jar: "soup", tin: "cylinder", stomach: "activity", gem: "gem", cross: "cross", tube: "test-tube", fork: "utensils",
};
const known = new Map<string, Promise<IconNode | null>>();

const KEY = "lauva-pictures";
let kept: Record<string, IconNode> | undefined;
/** The shapes that can be drawn at once: those in the app itself, and those this device loaded before. */
function atOnce(key: string): IconNode | undefined {
  if (!kept) {
    try {
      kept = (JSON.parse(window.localStorage.getItem(KEY) ?? "null") as typeof kept | null) ?? {};
    } catch {
      kept = {};
    }
  }
  return MORE[key] ?? kept[key];
}
function keep(key: string, node: IconNode) {
  kept = { ...kept, [key]: node };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Without storage they are loaded again when the app opens.
  }
}

/** One picture, the same for the screen and for paper. Null when there is none of that name. */
export function loadPicture(key: string): Promise<IconNode | null> {
  const loading =
    known.get(key) ??
    (async () => {
      const ready = atOnce(key);
      if (ready) return ready;
      const name = key.startsWith(PREFIX) ? key.slice(PREFIX.length) : SHORT[key];
      if (!name) return null;
      const { default: all } = await import("lucide-react/dynamicIconImports");
      const load = (all as unknown as Record<string, () => Promise<{ __iconData?: { node: IconNode } }>>)[name];
      const node = (load && (await load()).__iconData?.node) ?? null;
      if (node) keep(key, node);
      return node;
    })();
  known.set(key, loading);
  loading.catch(() => known.delete(key));
  return loading;
}

/** The shapes of a picture, to stand in a `Drawing` with a side of 24. */
export const draw = (node: IconNode): React.ReactNode[] => node.map(([tag, { key, ...shape }, inside], i) => createElement(tag, { key: key ?? i, ...shape }, inside && draw(inside)));

/** What a name is about, by a word in it, for a task without a picture of its own. The first that fits counts. */
const ABOUT: [RegExp, string][] = [
  [/\b(read|book|stud)/, "book-open"], [/\b(write|writing|journal|diary)/, "pen-line"], [/\b(meditat|breath|mindful)/, "brain"], [/\b(medicine|pill|vitamin|supplement|tablet)/, "pill"],
  [/\b(water|drink|hydrat)/, "glass-water"], [/\b(coffee|tea)\b/, "coffee"], [/\b(breakfast|egg)/, "egg-fried"], [/\b(vegetable|salad|veg)/, "salad"], [/\bfruit/, "apple"], [/\bdishwasher/, "lucide-lab:dishwasher"], [/\b(lunch|dinner|meal|eat|food|snack|dishes)/, "utensils"], [/\bcook/, "cooking-pot"],
  [/\b(walk|steps)/, "footprints"], [/\b(gym|workout|exercise|strength|training)/, "dumbbell"], [/\b(bike|cycling)/, "bike"], [/\bstretch/, "hugeicons:workout-stretching"], [/\b(yoga|posture)/, "person-standing"], [/\b(shower|bath)/, "shower-head"], [/\btongue/, "hugeicons:tongue"], [/\bfloss/, "hugeicons:dental-tooth"], [/\b(teeth|tooth)/, "toothbrush"], [/\bsmile/, "smile"], [/\b(cream|lotion)/, "tube-lotion"], [/\b(skin|face|hair|nails)/, "sparkles"],
  [/\b(sleep|bed|nap)/, "bed"], [/\b(wake|morning)/, "sunrise"], [/\b(evening|night)/, "moon"], [/\b(break|rest|fast|fasting|minutes?)\b/, "timer"], [/\b(phone|screen|scroll)/, "monitor-off"], [/\bmusic/, "music"], [/\b(cinema|film|movie)/, "cinema"], [/\b(sun|outside|outdoors)/, "sun"],
  [/\b(shop|groceries)/, "shopping-cart"], [/\b(laundry|washing)/, "washing-machine"], [/\b(clothes|iron|ironing)\b/, "shirt"], [/\b(rubbish|garbage|trash|bin)\b/, "trash-2"], [/\btoilet/, "toilet"], [/\bfridge/, "refrigerator"], [/\boven/, "hugeicons:oven"], [/\bmirror/, "mirror-round"], [/\bgrill/, "hugeicons:bbq-grill"], [/\bcupboard/, "hugeicons:cabinet-01"], [/\bsponge/, "hugeicons:cleaning-bucket"], [/\bsink/, "hugeicons:sink-02"], [/\bwindow/, "tabler:window"], [/\btowel/, "towel-rack"],
  [/\b(vacuum|hoover)/, "hugeicons:vacuum-cleaner"], [/\bmop/, "mop"], [/\bsweep/, "broom"], [/\bdust/, "feather"], [/\b(clean|tidy|wipe)/, "brush-cleaning"], [/\b(plant|flower|garden)/, "sprout"],
];
const pictureFor = (name: string): string | null => {
  const found = ABOUT.find(([word]) => word.test(name.toLowerCase()));
  return found ? keyOf(found[1]) : null;
};

/** Loads the pictures of these tasks ahead of time, so that a closed card has them when it opens. */
export function loadPicturesOf(tasks: { icon: string | null; name: string }[]) {
  for (const { icon, name } of tasks) {
    const key = icon ?? pictureFor(name);
    // One that can't be loaded now is tried again where it is shown.
    if (key) loadPicture(key).catch(() => undefined);
  }
}

/** The picture chosen for a task, else the one its name is about, else the tag that every word of one's own has. */
export function Picture({ icon: chosen, name, size = 24 }: { icon: string | null; name: string; size?: number }) {
  const icon = chosen ?? pictureFor(name);
  const ready = icon ? atOnce(icon) : undefined;
  const shape = icon && !ready ? shapes.get(icon) : undefined;
  const [loaded, setLoaded] = useState<{ icon: string; node: IconNode | null } | null>(null);
  useEffect(() => {
    if (!icon || ready || shape) return;
    let left = false;
    loadPicture(icon).then(
      (node) => !left && setLoaded({ icon, node }),
      () => !left && setLoaded({ icon, node: null }),
    );
    return () => void (left = true);
  }, [icon, ready, shape]);
  const node = ready ?? (loaded?.icon === icon ? loaded?.node : undefined);
  if (shape) return createElement(shape, { size, strokeWidth: LINE, absoluteStrokeWidth: true });
  // Empty for the moment it takes to load, the first time on this device.
  if (icon && node !== null) return <Drawing size={size} side={24}>{node && draw(node)}</Drawing>;
  return <Icon name="own" size={size} />;
}

export interface Found {
  key: string;
  /** Its name in its set, in words. */
  name: string;
}

type Shape = ComponentType<{ size?: number; strokeWidth?: number; absoluteStrokeWidth?: boolean }>;
/** Every Lucide picture by its key, once the library is here. */
const shapes = new Map<string, Shape>();
let library: Promise<Found[]> | null = null;
let all: Found[] | null = null;
/** The library, when it is already here. */
export const libraryAtOnce = () => all;
/** The pictures of other sets, then every Lucide picture once. Its file is large, so it is only fetched where an icon can be chosen. */
export function loadLibrary(): Promise<Found[]> {
  library ??= Promise.all([import("lucide-react"), import("lucide-react/dynamic")]).then(([lucide, { iconNames }]) => {
    const [named, icons] = [lucide, lucide.icons] as unknown as Record<string, Shape>[];
    const seen = new Set<Shape>();
    const more = Object.keys(MORE).map((key): Found => ({ key, name: nameOf(key) }));
    return (all = more.concat(iconNames.flatMap((key) => {
      const name = key.replace(/(^|-)(.)/g, (_, dash, letter: string) => letter.toUpperCase());
      shapes.set(PREFIX + key, named[name]);
      // Some have a second name, which can be drawn but isn't listed.
      if (!icons[name] || seen.has(icons[name])) return [];
      seen.add(icons[name]);
      return [{ key: PREFIX + key, name: nameOf(key) }];
    })));
  });
  library.catch(() => (library = null));
  return library;
}

export const nameOf = (key: string) => key.replace(SET, "").replace(/-\d+$/, "").replaceAll("-", " ");
export const picturesOf = (names: string[]) => names.map(keyOf);

/** Everyday words that Lucide calls something else. */
const ALSO: Record<string, string[]> = {
  fridge: ["refrigerator"], freezer: ["refrigerator", "snowflake"], rubbish: ["trash", "recycle"], garbage: ["trash"], bin: ["trash"], laundry: ["washing", "shirt"], clothes: ["shirt", "hanger"], iron: ["shirt"],
  dishes: ["utensils"],  cook: ["cooking", "chef"], clean: ["brush", "spray", "sparkle"], hoover: ["vacuum"], dust: ["feather"], window: ["blinds"], floss: ["tooth"], stretch: ["stretching"], plant: ["sprout", "leaf", "flower"],
  groceries: ["shopping"], basket: ["shopping"], sheets: ["bed"], duvet: ["bed"], sponge: ["bucket"], cupboard: ["cabinet"], cream: ["lotion"], shower: ["shower", "bath"], candle: ["flame"], money: ["wallet", "coins", "banknote"], bills: ["receipt", "wallet"], medicine: ["pill"], gym: ["dumbbell"], garden: ["shovel", "flower"], pet: ["paw", "dog", "cat"], shoes: ["footprints"], kids: ["baby"], tv: ["tv", "monitor"], tidy: ["archive", "box", "sofa"],
};

/** The pictures whose name has every word that is typed, or what it is also called. */
export function search(all: Found[], typed: string): Found[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const meant = words.map((word) => [word, ...Object.entries(ALSO).flatMap(([also, names]) => (word.length > 2 && also.startsWith(word) ? names : []))]);
  const starts = ({ name }: Found) => name.startsWith(words[0]);
  return all.filter(({ name }) => meant.every((some) => some.some((word) => ` ${name}`.includes(` ${word}`) || (word.length > 3 && name.includes(word))))).sort((a, b) => Number(starts(b)) - Number(starts(a)));
}
