import type { ReactNode } from "react";
import { Logo } from "./Name";
import "../styles/index.css";

/** A page with nothing on it but one message and the way on. */
export const Alone = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <main className="day alone">
    <Logo />
    <h1>{title}</h1>
    <p>{note}</p>
    {children}
  </main>
);
