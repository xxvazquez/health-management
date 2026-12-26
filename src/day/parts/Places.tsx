import { Icon, type IconName } from "./icons";

export type Place = "day" | "trends" | "shared";
const PLACES: { place: Place; name: string; icon: IconName }[] = [
  { place: "day", name: "Mine", icon: "day" },
  { place: "trends", name: "Trends", icon: "trends" },
  { place: "shared", name: "Shared", icon: "shared" },
];

export const placeName = (place: Place) => PLACES.find((one) => one.place === place)!.name;

/** The places of the app, always at the bottom of the screen. */
export function Places({ now, onGo }: { now: Place; onGo: (place: Place) => void }) {
  return (
    <nav className="places" aria-label="Places">
      {PLACES.map(({ place, name, icon }) => (
        <button key={place} aria-label={name} aria-current={place === now ? "page" : undefined} onClick={() => onGo(place)}>
          <Icon name={icon} size={24} />
          {name}
        </button>
      ))}
    </nav>
  );
}
