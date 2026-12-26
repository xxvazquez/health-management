import { afterEach, describe, expect, it, vi } from "vitest";
import { appVersion } from "./appVersion";

describe("appVersion", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("shows the commit date and time in Warsaw time", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.1.5");
    vi.stubEnv("NEXT_PUBLIC_COMMIT_HASH", "abc1234");
    vi.stubEnv("NEXT_PUBLIC_COMMIT_DATE", "2026-07-01T10:30:00Z");
    vi.useFakeTimers({ now: new Date("2026-12-26T12:00:00Z") });
    expect(appVersion()).toEqual({ version: "v0.1.5 · abc1234", date: "1 Jul, 12:30" });
    vi.setSystemTime(new Date("2027-01-02T12:00:00Z"));
    expect(appVersion().date).toBe("1 Jul 2026, 12:30");
    vi.useRealTimers();
  });
});
