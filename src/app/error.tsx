"use client";

import { Alone } from "@/day/parts/Alone";
import { Press } from "@/day/parts/Button";

/** Stands in for a page that crashed. Loading it anew also brings a newer version, if there is one. */
export default function Crashed() {
  return (
    <Alone title="Something went wrong" note="Your records are safe.">
      <Press main onClick={() => window.location.reload()}>
        Try again
      </Press>
    </Alone>
  );
}
