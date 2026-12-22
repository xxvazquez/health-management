import { test as base, expect, type Page } from "@playwright/test";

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

export const isPhone = () => test.info().project.name === "phone";

/** The page's large title. Drill-down screens hide the parent title, so
 * only the visible heading counts. */
export function pageTitle(page: Page) {
  return page.locator("h1").filter({ visible: true });
}

/** Log's day screen is titled with the date: "Tuesday 22 December", "Tue 22 December" on a phone. */
export const LOG_TITLE = /^\w+ \d+ \w+$/;

/** Opens a route and waits until it has rendered past its skeleton. */
export async function open(page: Page, path: string, title: string | RegExp) {
  await page.goto(path);
  await expect(pageTitle(page)).toHaveText(title, { useInnerText: true });
}
