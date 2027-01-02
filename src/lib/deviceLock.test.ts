// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forgetDeviceLock, isOwner } from "./deviceLock";

const [create, get] = [vi.fn(), vi.fn()];
/** The answer of a device, with what it says about the person. */
const answer = (said: number) => {
  const bytes = new Uint8Array(37);
  bytes[32] = said;
  return bytes.buffer;
};
const [THERE, RECOGNISED] = [1, 5];
const made = (said = RECOGNISED) => ({ rawId: new Uint8Array([1, 2, 3]).buffer, response: { getAuthenticatorData: () => answer(said) } });

beforeEach(() => {
  window.localStorage.clear();
  create.mockReset().mockResolvedValue(made());
  get.mockReset().mockResolvedValue({ response: { authenticatorData: answer(RECOGNISED) } });
  Object.defineProperty(navigator, "credentials", { configurable: true, value: { create, get } });
});
afterEach(() => window.localStorage.clear());

it("makes a passkey once for each person, and then asks for that one", async () => {
  expect(await isOwner("a")).toBe(true);
  expect(await isOwner("a")).toBe(true);
  expect(create).toHaveBeenCalledTimes(1);
  expect([...get.mock.calls[0][0].publicKey.allowCredentials[0].id]).toEqual([1, 2, 3]);
  await isOwner("b");
  expect(create).toHaveBeenCalledTimes(2);
  forgetDeviceLock("a");
  await isOwner("a");
  expect(create).toHaveBeenCalledTimes(3);
});

it("lets nobody in who wasn't recognised, or who stopped it", async () => {
  create.mockResolvedValueOnce(made(THERE));
  expect(await isOwner("a")).toBe(false);
  await isOwner("a");
  get.mockResolvedValueOnce({ response: { authenticatorData: answer(THERE) } });
  expect(await isOwner("a")).toBe(false);
  get.mockRejectedValueOnce(new DOMException("stopped", "NotAllowedError"));
  expect(await isOwner("a")).toBe(false);
});
