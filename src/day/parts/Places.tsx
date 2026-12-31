import { Icon, type IconName } from "./icons";
import { NewTag } from "./NewTag";

export type Place = "day" | "trends" | "shared";
const PLACES: { place: Place; name: string; icon: IconName }[] = [
  { place: "day", name: "Diary", icon: "diary" },
  { place: "trends", name: "Trends", icon: "trends" },
  { place: "shared", name: "Home", icon: "home" },
];

export const placeName = (place: Place) => PLACES.find((one) => one.place === place)!.name;

/** The places of the app, always at the bottom of the screen, with how many new messages wait in one. */
export function Places({ now, fresh = {}, onGo }: { now: Place; fresh?: Partial<Record<Place, number>>; onGo: (place: Place) => void }) {
  return (
    <nav className="places" aria-label="Places">
      {PLACES.map(({ place, name, icon }) => (
        <button key={place} aria-label={fresh[place] ? `${name}, ${fresh[place]} new` : name} aria-current={place === now ? "page" : undefined} onClick={() => onGo(place)}>
          <span>
            <Icon name={icon} size={24} />
            {fresh[place] ? <NewTag>{fresh[place]}</NewTag> : null}
          </span>
          {name}
        </button>
      ))}
    </nav>
  );
}
