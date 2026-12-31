// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";

const database = vi.hoisted(() => {
  const calls: string[] = [];
  const query = { eq: () => query, abortSignal: async () => (calls.push("delete"), { error: null }) };
  return { calls, from: () => ({ upsert: async () => (calls.push("upsert"), { error: null }), delete: () => query }), functions: { invoke: vi.fn() } };
});
vi.mock("./supabase/client", () => ({ supabase: database }));

const phone = { permission: "default" as NotificationPermission, answer: "granted" as NotificationPermission };
const device = { endpoint: "https://push.invalid/1", toJSON: () => ({ endpoint: "https://push.invalid/1", keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => (database.calls.push("unsubscribe"), true) };
const registration = { pushManager: { getSubscription: async () => device }, getNotifications: async () => [] };

beforeEach(() => {
  window.localStorage.clear();
  database.calls.length = 0;
  Object.assign(phone, { permission: "default", answer: "granted" });
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "AAAA");
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { get permission() { return phone.permission; }, requestPermission: async () => (phone.permission = phone.answer) });
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve(registration), getRegistration: async () => registration } });
});

it("stays off on this device once turned off, for that person only", async () => {
  const { notifying, startNotifying, stopNotifying } = await import("./push");
  expect(notifying("me")).toBe("unasked");
  expect(await startNotifying("me")).toBe("on");
  expect(await stopNotifying("me")).toBe("off");
  expect(database.calls).toEqual(["upsert", "delete", "unsubscribe"]);
  expect([notifying("me"), notifying("partner")]).toEqual(["off", "on"]);
  expect(await startNotifying("me")).toBe("on");
});

it("says that the phone blocks them, and forgets the device on signing out without turning them off", async () => {
  const { forgetDevice, notifying, startNotifying } = await import("./push");
  phone.answer = "denied";
  expect(await startNotifying("me")).toBe("blocked");
  expect(database.calls).toEqual([]);
  phone.permission = "granted";
  await forgetDevice("me");
  expect(database.calls).toEqual(["delete", "unsubscribe"]);
  expect(notifying("me")).toBe("on");
});
