import type { IconName } from "./parts/icons";
import { Row, Tile } from "./parts/Row";

interface Tip {
  icon: IconName;
  name: string;
  note: string;
  signedIn?: boolean;
}

/** Only what the app does and its screens don't show by themselves. */
const TIPS: { about: string; tips: Tip[] }[] = [
  {
    about: "Shortcuts",
    tips: [
      { icon: "hold", name: "Hold a box", note: "Move or archive it while you add or change a record" },
      { icon: "beside", name: "Two sections side by side", note: "Move one short section right after another in Edit" },
    ],
  },
  {
    about: "Good to know",
    tips: [
      { icon: "night", name: "The day ends at 3 AM", note: "1 at night still counts as the evening before" },
      { icon: "calendar", name: "Adding to an earlier day", note: "It gets the time it is now, so check the hour" },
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
    <section key={about}>
      <h3>{about}</h3>
      {tips
        .filter((tip) => signedIn || !tip.signedIn)
        .map(({ icon, name, note }) => (
          <Row key={name} picture={<Tile icon={icon} />} name={name} note={note} />
        ))}
    </section>
  ));
}
