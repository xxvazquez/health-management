import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { keep, makeCopy, type Copy } from "./copy";
import { Icon } from "./parts/icons";
import { Row } from "./parts/Row";

type State = "start" | "collecting" | "failed" | "kept" | Copy;

const NOTE = {
  start: "All your records in one file",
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
    else if (await keep(ready)) setState("kept");
  };
  return (
    <Row
      picture={
        <span className="tile">
          <Icon name="records" />
        </span>
      }
      name="Save a copy"
      note={<span role="status">{typeof state === "object" ? `Ready. Records in it: ${state.records.toLocaleString("en-GB")}` : NOTE[state]}</span>}
      end={ready && <span className="do">Save the file</span>}
      onClick={() => void tap()}
    />
  );
}
