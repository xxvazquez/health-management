import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { OnBand } from "./Section";

interface Props {
  /** Something is lost, or left. */
  bad?: boolean;
  submit?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

const look = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** The main action of a screen, or an answer to a question. */
export function Press({ main, bad, submit, href, ...rest }: Props & { main?: boolean; href?: string }) {
  const className = look("press", main && "main", bad && "bad");
  if (href) return <Link className={className} href={href}>{rest.children}</Link>;
  return <button type={submit ? "submit" : "button"} className={className} {...rest} />;
}

/** Everything else that is said in a word. With nothing to do it only looks like one, inside a line that is tapped as a whole. */
export function Word({ bad, submit, href, replace, ...rest }: Props & { href?: string; replace?: boolean }) {
  const className = look("word", bad && "bad");
  if (href) return <Link className={className} href={href} replace={replace}>{rest.children}</Link>;
  if (!rest.onClick && !submit) return <span className={className}>{rest.children}</span>;
  return <button type={submit ? "submit" : "button"} className={className} {...rest} />;
}

/** What is done to one row of a list, at its end: add, archive, bring back, delete. */
export const Act = ({ icon, says, onClick }: { icon: IconName; says: string; onClick: () => void }) => (
  <button className="act" aria-label={says} onClick={onClick}>
    <Icon name={icon} size={16} />
  </button>
);

/** How many of a long list are there before one asks for all. */
export const FEW = 5;
/** On the heading of a long list: shows all of it, and the `few` again. */
export const ShowAll = ({ count, few = FEW, whole, onTurn }: { count: number; few?: number; whole: boolean; onTurn: (whole: boolean) => void }) =>
  count > few && (
    <OnBand>
      <Word onClick={() => onTurn(!whole)}>{whole ? "Fewer" : `All ${count}`}</Word>
    </OnBand>
  );
