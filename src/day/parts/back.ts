import { useEffect, useRef } from "react";

/** One thing that is open, by the mark it has in the browser's history. */
interface Layer {
  mark: number;
  close: () => void;
}

/** What is open now, the topmost last. */
const layers: Layer[] = [];
/** Marks made since the page was loaded. One from before stands for nothing open here. */
let made = 0;
const since = Date.now();
let stepping = false;
let settling = 0;

const markNow = () => {
  const { layer, loaded } = window.history.state ?? {};
  return loaded === since ? (layer as number) : null;
};

/** Brings the history in line with what is open: the topmost gets a mark of its own, and once nothing is open the marks are taken away.
 * While something is open, the mark of what closed over it stays until the next Back or takes the next thing.
 * Taking it away is a step back too, and the browser can make one of that and a Back pressed at the same moment, which then does nothing. */
function settle() {
  if (stepping) return;
  const now = markNow();
  const top = layers.at(-1);
  if (!top) {
    if (now === null) return;
    stepping = true;
    window.history.back();
  } else if (now === null || now < top.mark) {
    const left = now !== null && !layers.some(({ mark }) => mark === now);
    window.history[left ? "replaceState" : "pushState"]({ ...window.history.state, layer: top.mark, loaded: since }, "");
  }
}
const settleSoon = () => {
  window.clearTimeout(settling);
  settling = window.setTimeout(settle);
};

function onBack() {
  if (stepping) stepping = false;
  else layers.at(-1)?.close();
  settleSoon();
}

/** Lets the phone's Back close what is open, instead of leaving the page. With several open it closes only the topmost.
 * `close` may decide to stay open. */
export function useBackCloses(open: boolean, close: () => void) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    window.addEventListener("popstate", onBack);
    const layer = { mark: ++made, close: () => latest.current() };
    layers.push(layer);
    settleSoon();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      settleSoon();
    };
  }, [open]);
}
