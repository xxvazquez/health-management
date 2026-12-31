import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { canNotify, notifying, startNotifying, stopNotifying } from "@/lib/push";
import { usFrom } from "./home/home";
import { NotSaved } from "./parts/NotSaved";
import { Row, Tile } from "./parts/Row";
import { Toggle } from "./parts/Toggle";

const NAME = "Message notifications";

/** Whether this device says that a message arrived. Only where it can, and for someone with a partner. */
export function Notifications() {
  const { owner, rows } = useData();
  const [state, setState] = useState(() => (canNotify() ? notifying(owner) : null));
  const [failed, setFailed] = useState(false);
  if (!state || !usFrom(rows("partner_links"), owner).partner) return null;
  const turn = async (on: boolean) => {
    setFailed(false);
    try {
      setState(await (on ? startNotifying(owner) : stopNotifying(owner)));
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      {failed && <NotSaved />}
      <Row picture={<Tile icon="bell" />} name={NAME} note={state === "blocked" ? "Blocked in the settings of this device" : "On this device"} end={state !== "blocked" && <Toggle says={NAME} on={state === "on"} onTurn={(on) => void turn(on)} />} />
    </>
  );
}
