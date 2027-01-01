import { loadPicture } from "../parts/pictures";

/** What draws the PDF is a large file of its own, so opening the app doesn't wait for it. */
export const loadPrinter = () => import("./sheetsPdf");

/** Resolves once the service worker keeps what this page fetches. */
const keeping = () =>
  new Promise<void>((resolve) => {
    if (navigator.serviceWorker.controller) resolve();
    else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
  });

/** Fetches all that printing needs ahead of time, so that the first PDF can also be made offline, or after a new version took the place of these files. */
export async function keepPrinter(pictures: string[]) {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  await keeping();
  if (!navigator.onLine) return;
  const printer = await loadPrinter();
  await Promise.all([printer.keepFonts(), ...[...pictures, printer.EMPTY_ICON].map(loadPicture)]);
}
