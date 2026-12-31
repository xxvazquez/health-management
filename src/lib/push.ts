import { supabase } from "./supabase/client";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const LEAVING_MS = 5000;
const offKey = (owner: string) => `lauva-notifications-off ${owner}`;

/** Whether this device can get notifications. On an iPhone only the installed app can. */
export const canNotify = () => Boolean(supabase && PUBLIC_KEY) && typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function isOff(owner: string): boolean {
  try {
    return window.localStorage.getItem(offKey(owner)) !== null;
  } catch {
    return false;
  }
}
function turnedOff(owner: string, off: boolean) {
  try {
    if (off) window.localStorage.setItem(offKey(owner), "1");
    else window.localStorage.removeItem(offKey(owner));
  } catch {
    // Without storage they are on again the next time the app opens.
  }
}

export type Notifying = "on" | "off" | "blocked" | "unasked";
/** They are on until the person turns them off on this device. The phone itself can block them, and has to be asked once. */
export function notifying(owner: string): Notifying {
  if (isOff(owner)) return "off";
  return Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "blocked" : "unasked";
}

const bytesOf = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (sign) => sign.charCodeAt(0));

/** Tells the server where this device is. The phone may change that by itself, so it is done each time the app opens. */
export async function keepNotified(owner: string): Promise<void> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const device = (await pushManager.getSubscription()) ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesOf(PUBLIC_KEY!) }));
  const { endpoint, keys } = device.toJSON();
  const { error } = await supabase!.from("push_subscriptions").upsert({ user_id: owner, endpoint, p256dh: keys?.p256dh, auth_key: keys?.auth, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, { onConflict: "user_id,endpoint" });
  if (error) throw new Error(error.message);
}

/** Only from a tap, because a phone asks at no other moment. */
export async function startNotifying(owner: string): Promise<Notifying> {
  if ((await Notification.requestPermission()) === "granted") {
    await keepNotified(owner);
    turnedOff(owner, false);
  }
  return Notification.permission === "default" ? "off" : notifying(owner);
}

/** Ends them on this device only. */
async function leave(owner: string) {
  const registration = await navigator.serviceWorker.getRegistration();
  const device = await registration?.pushManager.getSubscription();
  if (!device) return;
  // Without a connection its row stays, and the server forgets it with the next one it can't deliver.
  await supabase!.from("push_subscriptions").delete().eq("user_id", owner).eq("endpoint", device.endpoint).abortSignal(AbortSignal.timeout(LEAVING_MS));
  await device.unsubscribe();
}
export async function stopNotifying(owner: string): Promise<Notifying> {
  await leave(owner);
  turnedOff(owner, true);
  return "off";
}

/** The next person to sign in here never sees who writes to this one. */
export async function forgetDevice(owner: string): Promise<void> {
  if (!canNotify()) return;
  await leave(owner).catch(() => undefined);
  void showUnread(0);
}

/** The number on the app's icon. With nothing new, what was announced goes too. */
export async function showUnread(n: number): Promise<void> {
  try {
    if (n > 0) return await navigator.setAppBadge?.(n);
    await navigator.clearAppBadge?.();
    const registration = await navigator.serviceWorker.getRegistration();
    (await registration?.getNotifications())?.forEach((one) => one.close());
  } catch {
    // Not every device has a number on its icon.
  }
}

const tell = async (body: { id: unknown; remind?: true }) => (await supabase!.functions.invoke("notify-message", { body })) as { data: { sent?: number; read?: true } | null; error: unknown };
/** A message is in the database: the other person's devices say so. When that fails, the reminder of the next morning is left. */
export const tellOfMessage = (id: unknown) => void (PUBLIC_KEY && tell({ id }).catch(() => undefined));

export type Reminded = "reminded" | "read" | "nowhere" | "failed";
export async function remindOf(talk: string): Promise<Reminded> {
  const { data, error } = await tell({ id: talk, remind: true }).catch((error: unknown) => ({ data: null, error }));
  if (error || !data) return "failed";
  return data.read ? "read" : data.sent ? "reminded" : "nowhere";
}
