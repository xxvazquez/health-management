import { cleanup } from "@testing-library/react";

/** For afterEach: takes the screen away and lets what it had started finish,
 * so that nothing still runs once the test and its browser are gone. */
export async function leaveScreen() {
  cleanup();
  await new Promise((later) => setTimeout(later, 50));
}
