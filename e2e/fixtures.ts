import { test as base, expect } from "@playwright/test";

type Fixtures = {
  /** Problems a test expects (e.g. the 404 page's own 404), matched against
   * each recorded problem. */
  expectedProblems: RegExp | null;
  /** Fails the test on any uncaught exception, console error, same-origin
   * HTTP error or request to another origin. */
  guard: void;
};

export const test = base.extend<Fixtures>({
  expectedProblems: [null, { option: true }],
  guard: [
    async ({ page, baseURL, expectedProblems }, use) => {
      const problems: string[] = [];
      const origin = new URL(baseURL!).origin;

      // Signed out, the app must not touch the network beyond its own files.
      await page.route(
        (url) => url.origin !== origin,
        (route) => {
          problems.push(`external request: ${route.request().url()}`);
          return route.abort();
        },
      );
      page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(`console: ${message.text()}`);
      });
      page.on("response", (response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });

      await use();

      const unexpected = problems.filter((problem) => !expectedProblems?.test(problem));
      expect(unexpected, "page problems").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
