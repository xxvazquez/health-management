import type { ReactNode } from "react";
import { Word } from "./Button";
import { Icon } from "./icons";
import { NO_CONNECTION } from "./words";

/** Something quiet to know, in the middle of the page. */
export const Quiet = ({ children }: { children: ReactNode }) => <p className="quiet">{children}</p>;

/** Every warning in the app: what is happening, in one short line beside what it is about. */
export const Hint = ({ children }: { children: ReactNode }) => (
  <p className="hint" role="alert">
    <Icon name="warning" size={16} />
    <span>{children}</span>
  </p>
);

/** A part of the app that didn't load: without a connection, or because a newer version took its place. */
export const NotLoaded = ({ to }: { to: string }) =>
  navigator.onLine ? (
    <>
      Lauva has to load again to {to}. <Word onClick={() => window.location.reload()}>Load again</Word>
    </>
  ) : (
    NO_CONNECTION
  );
