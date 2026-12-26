import type { MouseEvent } from "react";

/** Stops following the page of the tap before. */
let release = () => {};

/** Keeps the page where it is when a tap makes it shorter. Near its end the browser would move everything down under the
 * finger. So the page stays as long as it was, until it is scrolled back to what is really there. */
export function keepPlace({ currentTarget: page }: MouseEvent<HTMLElement>) {
  const end = () => window.scrollY + window.innerHeight;
  // Before letting go, or the page would already move.
  let kept = end();
  release();
  page.style.minHeight = `${kept}px`;
  const follow = () => {
    kept = Math.min(kept, end());
    page.style.minHeight = `${kept}px`;
    if (page.offsetHeight > kept + 1) release();
  };
  window.addEventListener("scroll", follow, { passive: true });
  release = () => {
    window.removeEventListener("scroll", follow);
    page.style.minHeight = "";
    release = () => {};
  };
}
