import Link from "next/link";
import type { ReactNode } from "react";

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
export const Press = ({ main, bad, submit, ...rest }: Props & { main?: boolean }) => <button type={submit ? "submit" : "button"} className={look("press", main && "main", bad && "bad")} {...rest} />;

/** Everything else that is said in a word. With nothing to do it only looks like one, inside a line that is tapped as a whole. */
export function Word({ bad, submit, href, replace, ...rest }: Props & { href?: string; replace?: boolean }) {
  const className = look("word", bad && "bad");
  if (href) return <Link className={className} href={href} replace={replace}>{rest.children}</Link>;
  if (!rest.onClick && !submit) return <span className={className}>{rest.children}</span>;
  return <button type={submit ? "submit" : "button"} className={className} {...rest} />;
}
