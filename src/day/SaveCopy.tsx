import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { keep, makeCopy, type Copy } from "./copy";
import { Word } from "./parts/Button";
import { Row, Tile } from "./parts/Row";

type State = "start" | "collecting" | "failed" | "kept" | Copy;

const NOTE = {
  start: "One file that anyone who has it can read",
  collecting: "Collecting your records…",
  failed: "Couldn’t collect everything, so no copy was made. Try again.",
  kept: "Your copy is made",
};

/** Saves a copy in two taps: collecting everything takes longer than a phone lets one tap wait for its share sheet. */
export function SaveCopy({ owner }: { owner: string }) {
  const { waiting } = useData();
  const [state, setState] = useState<State>("start");
  const ready = typeof state === "object" ? state : null;
  const collect = async () => {
    setState("collecting");
    try {
      setState(await makeCopy(owner, waiting));
    } catch {
      setState("failed");
    }
  };
  const tap = async () => {
    if (state === "collecting") return;
    if (!ready) await collect();
    else if (await keep(ready.file)) setState("kept");
  };
  return (
    <Row
      picture={<Tile icon="records" />}
      name="Save a copy"
      note={<span role="status">{typeof state === "object" ? `Ready. Records in it: ${state.records.toLocaleString("en-GB")}` : NOTE[state]}</span>}
      end={ready && <Word>Save the file</Word>}
      onClick={() => void tap()}
    />
  );
}
