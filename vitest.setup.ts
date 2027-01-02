// The jest-dom matchers (toBeInTheDocument, toHaveTextContent, ...) are only
// needed by @vitest-environment jsdom files, and loading them takes seconds,
// so the other tests skip them.
if (typeof window !== "undefined") {
  await import("@testing-library/jest-dom/vitest");
  // Every look at the screen holds up what it waits for, so a slow computer needs far more than the usual second.
  const { configure } = await import("@testing-library/react");
  configure({ asyncUtilTimeout: 15_000 });
  // jsdom has none. Nothing is ever scrolled there.
  window.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  // It can’t open a dialog either.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
}

// Tests never reach a server: one that needs an answer brings its own fetch.
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost");
  if (!LOCAL.has(url.hostname)) throw new Error(`Tests can't contact ${url.hostname}`);
  return realFetch(input, init);
};

export {};
