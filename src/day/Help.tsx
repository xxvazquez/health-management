import type { IconName } from "./parts/icons";
import { Row, Tile } from "./parts/Row";
import { Section } from "./parts/Section";

interface Tip {
  icon: IconName;
  name: string;
  note: string;
  /** Only with an account. */
  signedIn?: true;
}

/** Only what the app does and its screens don't show by themselves. */
const TIPS: { about: string; tips: Tip[] }[] = [
  {
    about: "Shortcuts",
    tips: [
      { icon: "hold", name: "Hold a row or a box", note: "Drag it to another place while you add or change a stool" },
      { icon: "beside", name: "Two sections side by side", note: "Move one short section right after another in Edit" },
    ],
  },
  {
    about: "Good to know",
    tips: [
      { icon: "night", name: "The day ends at 3 AM", note: "1 at night still counts as the evening before" },
      { icon: "blood", name: "Your period", note: "In the calendar, hold Period below the days, then tap each day" },
      { icon: "calendar", name: "Adding to an earlier day", note: "It gets the time it is now, so check the hour" },
      { icon: "onPaper", name: "A task from paper and phone", note: "It counts once. Tap one from paper to take it away" },
      { icon: "home", name: "Both of you did it", note: "Tap the task, then Both. It replaces a task of one of you" },
    ],
  },
  {
    about: "If something happens",
    tips: [
      { icon: "devices", name: "A record changed on two devices", note: "Lauva asks which version to keep" },
      { icon: "password", name: "New password", note: "Sign out, then tap Forgot password?", signedIn: true },
    ],
  },
];

export function Help({ signedIn }: { signedIn: boolean }) {
  return TIPS.map(({ about, tips }) => (
    <Section key={about} heading={about}>
      {tips
        .filter((tip) => signedIn || !tip.signedIn)
        .map(({ icon, name, note }) => (
          <Row key={name} picture={<Tile icon={icon} />} name={name} note={note} />
        ))}
    </Section>
  ));
}
