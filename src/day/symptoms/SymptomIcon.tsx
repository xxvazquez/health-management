import { Drawing } from "../parts/Drawing";
import { Icon } from "../parts/icons";
import { draw } from "../parts/pictures";
import { WordIcon } from "../stool/stoolIcons";
import { SYMPTOMS } from "./symptomPictures";

/** What a symptom shows, by the words in its name. The first that fits counts, so what says more stands first. */
const ABOUT: [RegExp, keyof typeof SYMPTOMS][] = [
  [/tension.*headache|headache.*tension/, "head-bandage"],
  [/migraine/, "migraine"],
  [/headache|\bhead\b/, "headache"],
  [/dizz|vertigo|light.?headed|faint/, "dizziness"],
  [/\bfog/, "brain-fog"],
  [/hoars|voice|sore throat/, "sore-throat"],
  [/cough/, "cough"],
  [/esophag|oesophag|throat|swallow/, "throat"],
  [/heartburn|reflux|acid/, "heartburn"],
  [/bloat|swollen belly/, "bloating"],
  [/appetite/, "appetite-loss"],
  [/flatulence|\bgas\b|\bwind\b/, "bad-odor"],
  [/nausea|vomit|\bsick/, "vomiting"],
  [/(abdom|belly|stomach|tummy).*(pressure|tight|full)/, "belly-pad"],
  [/abdom|belly|stomach|tummy/, "stomach-ache"],
  [/cramp|period pain|menstr/, "uterus"],
  [/dry mouth/, "dry-mouth"],
  [/thirst/, "thirst"],
  [/tooth|teeth/, "toothache"],
  [/nail/, "broken-nail"],
  [/\btoe|foot|feet/, "toes"],
  [/neck|cervical/, "neck-pain"],
  [/lower back|lumbar|spine/, "spine-curve"],
  [/\bback\b/, "back-pain"],
  [/shoulder/, "shoulder-pain"],
  [/chest/, "chest-pain"],
  [/joint|knee|hip|elbow|wrist/, "joint-pain"],
  [/nerve|tingl|numb/, "nerve-pain"],
  [/fever|chill/, "fever"],
  [/insomnia|sleepless|bad sleep/, "insomnia"],
  [/sleep|drows/, "sleepy"],
  [/fatigue|exhaust|weak/, "fatigue"],
  [/tired/, "mood-tired"],
  [/anxi|panic|worr/, "anxiety-symptom"],
  [/stress|irrita|anger|angry/, "stress-symptom"],
  [/sad|low mood|cry/, "low-mood"],
  [/shut.?down|burn.?out/, "head-battery-low"],
  [/switch|overwhelm/, "head-tangle"],
  [/focus|concentrat/, "accuracy-target"],
  [/calm|relax|\bpatien/, "mood-calm"],
  [/\bmotivat/, "mood-motivated"],
  [/lonel/, "mood-lonely"],
  [/pain|ache|sore/, "pain-face"],
];
/** What is felt there has its drawing in the sheet of a stool. */
const BEHIND = /\banal\b/;

/** What a symptom looks like, or a thermometer for one whose name says nothing that can be shown. On a slider it is a slider. */
export function SymptomIcon({ name, size = 24, scale }: { name: string; size?: number; scale?: boolean }) {
  const plain = name.toLowerCase();
  if (BEHIND.test(plain)) return <WordIcon word={/cramp/.test(plain) ? "Anal cramping" : "Anal pressure"} size={size} />;
  const about = ABOUT.find(([words]) => words.test(plain))?.[1] ?? (scale ? "mood-scale" : undefined);
  if (!about) return <Icon name="symptoms" size={size} />;
  return (
    <Drawing size={size} side={24}>
      {draw(SYMPTOMS[about])}
    </Drawing>
  );
}

/** The same for something on a slider. */
export const FeelingIcon = ({ of: { id, name }, size = 24 }: { of: { id: string; name: string }; size?: number }) => (id === "mood" || id === "energy" ? <Icon name={id} size={size} /> : <SymptomIcon name={name} size={size} scale />);
