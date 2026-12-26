import { useData } from "@/data/DataProvider";
import { Quiet } from "./Message";
import { NotSaved } from "./NotSaved";

/** In place of the records until they are on the device. */
export function Arriving() {
  const { unreachable, tryAgain } = useData();
  return unreachable ? <NotSaved what="Couldn’t load your records." onRetry={tryAgain} /> : <Quiet>Loading your records…</Quiet>;
}
