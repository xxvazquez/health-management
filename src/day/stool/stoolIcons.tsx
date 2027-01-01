import type { ReactNode } from "react";
import { Drawing } from "../parts/Drawing";
import { Icon, type IconName } from "../parts/icons";

/** The seven Bristol types, each drawn as it looks. No icon set has them. */
const TYPES: Record<number, ReactNode> = {
  1: <><circle cx="8" cy="10" r="3"/><circle cx="17" cy="8" r="2.6"/><circle cx="20" cy="16" r="3"/><circle cx="11" cy="18" r="2.8"/></>,
  2: <><path d="M5 15c-1-4 3-6 5-4 1-3 6-3 7 0 3-2 7 1 6 4s-4 4-6 2c-2 3-5 3-7 1-2 1-4.5 0-5-3Z"/></>,
  3: <><rect x="4" y="10" width="20" height="9" rx="4.5"/><path d="M10 11v4M15 11v3M19 12v4"/></>,
  4: <><rect x="4" y="10.5" width="20" height="7.5" rx="3.75"/></>,
  5: <><path d="M4 11.5c-.3-2.6 1.8-4.4 4-3.9 1.4-1.6 4.3-1.3 5.2.6 1.9.5 2.6 2.8 1.3 4.3-.6 1.7-2.8 2.2-4.2 1.3-2 1.3-6 .6-6.3-2.3Z"/><path d="M13 20c-.1-2.2 1.7-3.5 3.5-3 1.3-1.5 3.9-1.2 4.8.5 2 .3 3 2.3 1.9 3.9-.8 1.5-2.9 1.7-4.1.7-2.1 1.2-5.9.7-6.1-2.1Z"/></>,
  6: <><path d="M5 15.5c-.3-1 .3-2 1.5-2.3-.3-1.2.6-2.4 2-2.2.2-1.3 1.7-2 2.8-1.2.8-1 2.4-.8 3 .3 1.2-.5 2.6.4 2.6 1.7 1.3.1 2.1 1.4 1.6 2.6 1 .5 1.1 2-.1 2.6-4.4 1.4-9 1.6-13.4-.1Z"/></>,
  7: <><path d="M4 11c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M4 16c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/></>,
};

/** The words Day offers, by their stored name. */
const WORDS: Record<string, IconName> = {
  Bleeding: "blood",
  "Burning sensation": "burning",
  Urgency: "urgent",
  "Visible food particles": "food",
  "Excessive flatulence": "gas",
  Smelly: "smelly",
  Sticky: "sticky",
  Straining: "straining",
  Floats: "floats",
  "Partially Floats": "partly",
  Clean: "clean",
  Water: "water",
  "Water and soap": "soap",
  "Wet wipes": "wipes",
};
/** The body from behind, for what is felt there. */
const BEHIND = "M64 24C64 64 32 84 32 132V232M192 24C192 64 224 84 224 132V232M64 144C84 164 120 160 128 132C136 160 172 164 192 144M128 132V84";
/** Words no icon set has a clear picture for, drawn in lines as thick as those of the icons, on a square of 256. */
const DRAWN: Record<string, string> = {
  "Abdominal cramps": "M60 28C60 76 36 92 36 140C36 176 52 196 52 228M196 28C196 76 220 92 220 140C220 176 204 196 204 228M144 80L108 132H148L112 184",
  "Anal cramping": `${BEHIND}M80 216L104 188L128 220L152 188L176 216`,
  "Anal pressure": `${BEHIND}M128 180V232M100 206L128 232L156 206`,
  "Tense pelvic floor": `${BEHIND}M76 184L104 208L76 232M180 184L152 208L180 232`,
  "Incomplete evacuation": "M124 76H76A52 52 0 0 0 76 180H124M160 76H180M160 180H180M214 92A52 52 0 0 1 214 164",
  Mucus: "M32 48H224M48 48V112C48 136 84 136 84 112C84 92 112 92 112 112V192C112 218 152 218 152 192V120C152 100 176 100 176 120V136C176 160 208 160 208 136V48",
};
/** How much of the paper has a pale tint: the end of the sheet, all of it, or the roll as well. */
const TINT: Record<string, string> = {
  "Slightly Dirty": "M104 168H232V216H104Z",
  Dirty: "M104 120H232V216H104Z",
  "Very Dirty": "M64 40H192C212 40 232 74 232 120V216H104V120C104 70 80 40 64 40Z",
};

/** The icon of a word for a stool. The person's own words share one. */
export function WordIcon({ word, size }: { word: string; size?: number }) {
  if (word in TINT)
    return (
      <Icon name="paper" size={size}>
        <path d={TINT[word]} opacity=".35" />
      </Icon>
    );
  if (word in DRAWN)
    return (
      <Icon size={size}>
        <path d={DRAWN[word]} fill="none" stroke="currentColor" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
      </Icon>
    );
  return <Icon name={WORDS[word] ?? "own"} size={size} />;
}

/** Stool as a whole, never one of its types. The outline is Tabler's "poo" without its face. */
export const StoolIcon = ({ size = 20 }: { size?: number }) => (
  <Drawing size={size} side={24} trim={1.5}>
    <path d="M11 4c2 0 3.5 1.5 3.5 4h.164a2.5 2.5 0 0 1 2.196 3.32a3 3 0 0 1 1.615 3.063a3 3 0 0 1-1.299 5.607h-10.176a3 3 0 0 1-1.474-5.613a3 3 0 0 1 1.615-3.062a2.5 2.5 0 0 1 2.195-3.32h.164c1.5 0 2.5-2 1.5-4M16.9 11.3c-1.2 1-3.4 1.4-5.9 1.2M18.5 14.4c-1.8 1.6-5 2.2-8.5 1.9" />
  </Drawing>
);

const SIZE: Record<string, number> = { Small: 12, Medium: 17, Large: 22 };
/** How large it was, as the icon of a stool in that size. */
export const SizeIcon = ({ size }: { size: string }) => <StoolIcon size={SIZE[size]} />;

export const TypeIcon = ({ type, size }: { type: number; size?: number }) => <Drawing size={size}>{TYPES[type]}</Drawing>;
