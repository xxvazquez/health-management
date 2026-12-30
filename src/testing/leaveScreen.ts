import { cleanup } from "@testing-library/react";

/** For afterEach: takes the screen away and lets what it had started finish,
 * so that nothing still runs once the test and its browser are gone. What it kept for the next opening goes too. */
export async function leaveScreen() {
  cleanup();
  await new Promise((later) => setTimeout(later, 50));
  window.localStorage.clear();
}
