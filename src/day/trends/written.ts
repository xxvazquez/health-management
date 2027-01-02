import { levelOf } from "../../../supabase/functions/_shared/records";
import type { Entry } from "../journal/journal";
import { wordsOf } from "../journal/signs";
import { daysBefore, LEVELS } from "./marked";
import type { Point } from "./statistics";
import type { Weeks } from "./weeks";

/** An average of fewer days than this says too little. */
export const LEAST_WRITTEN = 5;
/** So many words are shown, and none that was written fewer times. */
const MOST_WORDS = 10;
const LEAST_TIMES = 3;

/** The small words that join the others, in English and Spanish, without accents. */
const SMALL = new Set(
  `a about after again all also am an and any are aren't as at be because been before being both but by can can't could couldn't did didn't do does doesn't doing don't down even for from get go going got had hadn't has hasn't have haven't having he he'd he'll he's her here hers herself him himself his how i i'd i'll i'm i've if in into is isn't it it's its itself just let me more most much my myself no nor not now of off on once one only or other our ours out over own really same she she'd she'll she's should shouldn't so some still such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up us very was wasn't we we'd we'll we're we've were weren't what what's when where which while who whom why will with won't would wouldn't you you'd you'll you're you've your yours yourself
  al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuando de del desde donde dos durante e el ella ellas ellos en entre era eran eres es esa esas ese eso esos esta estaba estado estamos estan estar estas este esto estos estoy fue fueron fui ha habia hace hacer hacia han has hasta hay he hemos la las le les lo los luego mas me mi mientras mis mucha muchas mucho muchos muy nada ni no nos nosotros o otra otras otro otros para pero poco por porque pues que quien se sea ser si sido sin sobre solo son soy su sus tal tambien tan tanto te tengo tiene tienen toda todas todavia todo todos tu tus un una unas uno unos va voy y ya yo`.split(/\s+/),
);
const plain = (word: string) => word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** Every word of a text, as it was written. */
const wordsIn = (text: string) => text.replace(/’/g, "'").match(/[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];

/** The words of each day, of all its entries together. A day without any isn’t there. */
export function writtenByDay(entries: Entry[]): Map<string, string[]> {
  const days = new Map<string, string[]>();
  for (const { date, body } of entries) {
    const words = wordsIn(wordsOf(body));
    if (words.length) days.set(date, [...(days.get(date) ?? []), ...words]);
  }
  return days;
}

/** How many words a day has on average, of the days with any. */
export interface Average {
  words: number;
  days: number;
}
const averageOf = (days: string[][]): Average => ({ words: days.length ? Math.round(days.reduce((sum, { length }) => sum + length, 0) / days.length) : 0, days: days.length });

/** The words used most, each as it was mostly written, the same with a capital as one. */
function usedMost(words: string[]): { word: string; times: number }[] {
  const all = new Map<string, Map<string, number>>();
  for (const word of words) {
    if (word.length < 2 || !/\p{L}/u.test(word) || SMALL.has(plain(word))) continue;
    const key = word.toLowerCase();
    const ways = all.get(key) ?? all.set(key, new Map()).get(key)!;
    ways.set(word, (ways.get(word) ?? 0) + 1);
  }
  return [...all]
    .map(([key, ways]) => ({ word: [...ways].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] === key) ? b : a))[0], times: [...ways.values()].reduce((a, b) => a + b) }))
    .filter(({ times }) => times >= LEAST_TIMES)
    .sort((a, b) => b.times - a.times || a.word.localeCompare(b.word))
    .slice(0, MOST_WORDS);
}

/** What was written from the week `start` on: how much on a day, beside the time before, week by week, on days of a low, middle and high `mood`, and the words used most.
 * A day without an entry, or without a mood, is left out and never counts as none. */
export function writtenIn(days: Map<string, string[]>, mood: Map<string, number>, weeks: Weeks, start: number) {
  const ever = [...days].filter(([date]) => date <= weeks.today);
  const dates = ever.map(([date]) => date);
  const looked = ever.filter(([date]) => (weeks.of(date) ?? -1) >= start);
  const earlier = daysBefore(dates, weeks, start);
  const before = earlier && averageOf(ever.filter(([date]) => date >= earlier.from && date <= earlier.to).map(([, words]) => words));
  const points: Point[] = [...new Set(looked.map(([date]) => weeks.of(date)!))].sort((a, b) => a - b).map((week) => ({ week, value: averageOf(looked.filter(([date]) => weeks.of(date) === week).map(([, words]) => words)).words }));
  return {
    all: averageOf(looked.map(([, words]) => words)),
    before: before && before.days >= LEAST_WRITTEN ? before : null,
    points,
    moods: LEVELS.map((_, level) => averageOf(looked.filter(([date]) => mood.has(date) && levelOf(mood.get(date)!) === level).map(([, words]) => words))),
    most: usedMost(looked.flatMap(([, words]) => words)),
  };
}
