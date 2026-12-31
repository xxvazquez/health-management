import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { supabaseServer } from "./server";
import { RefusedError, StuckError, UnreachableError } from "./sync";

const base = { id: "s1", user_id: "me", note: null, updated_at: "2026-12-24T08:00:00.123456+00:00" };

function connect(answer: (request: { method: string; url: URL; body: unknown }) => Response | Promise<Response>, owner: string | null = "me") {
  const requests: { method: string; url: URL; body: unknown }[] = [];
  const client = createClient("https://example.invalid", "anon", {
    auth: { persistSession: false },
    global: {
      fetch: async (input, init) => {
        const request = { method: init?.method ?? "GET", url: new URL(String(input)), body: init?.body ? JSON.parse(String(init.body)) : null };
        requests.push(request);
        return answer(request);
      },
    },
  });
  vi.spyOn(client.auth, "getSession").mockResolvedValue({ data: { session: owner ? { user: { id: owner } } : null }, error: null } as never);
  return { server: supabaseServer(client), requests };
}
const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("the server", () => {
  it("changes or deletes only the version last seen, to the microsecond", async () => {
    const { server, requests } = connect(() => json([]));
    expect(await server.update("stool_logs", base, { ...base, note: "x" })).toBeNull();
    expect(await server.remove("stool_logs", base)).toBe(false);
    for (const { url } of requests) {
      expect(url.searchParams.get("updated_at")).toBe(`eq.${base.updated_at}`);
      expect(url.searchParams.get("id")).toBe("eq.s1");
      expect(url.searchParams.get("user_id")).toBe("eq.me");
    }
  });

  it("never puts the words of a message in an address, nor sends the hours the database gives it", async () => {
    const { server, requests } = connect(() => json([]));
    const message = { id: "n1", user_id: "me", body: "A secret", subject: "Us", created_at: "2026-12-24T08:00:00+00:00", last_message_at: "2026-12-24T08:00:00+00:00", sender_read_at: null, recipient_read_at: "2026-12-24T09:00:00.5+00:00", sender_favourited: false, recipient_favourited: false, sender_tapback: null, recipient_tapback: null };
    await server.update("notes", message, { ...message, sender_tapback: "heart" });
    expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({ select: "*", id: "eq.n1", sender_read_at: "is.null", recipient_read_at: `eq.${message.recipient_read_at}`, sender_favourited: "eq.false", recipient_favourited: "eq.false", sender_tapback: "is.null", recipient_tapback: "is.null" });
    expect(requests[0].body).not.toHaveProperty("created_at");
    expect(requests[0].body).not.toHaveProperty("last_message_at");
  });

  it("compares every value where a table has no version, and sends no generated column", async () => {
    const { server, requests } = connect(() => json([]));
    const category = { id: "c", user_id: "me", name: "Head", name_key: "head", icon: null };
    await server.update("categories", category, { ...category, name: "Skin" });
    expect(Object.fromEntries(requests[0].url.searchParams)).toMatchObject({ id: "eq.c", name: "eq.Head", icon: "is.null" });
    expect(requests[0].url.searchParams.has("name_key")).toBe(false);
    expect(requests[0].body).toEqual({ id: "c", user_id: "me", name: "Skin", icon: null });
  });

  it("asks for shared records without saying whose, and keeps its own user_id to itself", async () => {
    const task = { id: "h", owner_id: "partner", name: "Vacuum", reminded_on: null, updated_at: base.updated_at };
    const { server, requests } = connect(({ method }) => (method === "GET" ? json([task], 200, { "content-range": "0-0/1" }) : json([task])));
    const [mine] = await server.all("me", "home_tasks");
    expect(mine).toEqual({ ...task, user_id: "me" });
    expect(await server.update("home_tasks", mine, { ...mine, name: "Hoover" })).toEqual(mine);
    for (const { url } of requests) expect(url.search).not.toContain("user_id");
    expect(requests[1].body).toEqual({ id: "h", owner_id: "partner", name: "Hoover", updated_at: base.updated_at });
  });

  it("asks nothing when someone else, or nobody, is signed in", async () => {
    for (const owner of [null, "you"]) {
      const { server, requests } = connect(() => json([]), owner);
      await expect(server.all("me", "stool_logs")).rejects.toThrow(UnreachableError);
      await expect(server.find("stool_logs", base)).rejects.toThrow(UnreachableError);
      await expect(server.insert("stool_logs", base)).rejects.toThrow(UnreachableError);
      await expect(server.update("stool_logs", base, base)).rejects.toThrow(UnreachableError);
      await expect(server.remove("stool_logs", base)).rejects.toThrow(UnreachableError);
      expect(requests).toEqual([]);
    }
  });

  it("takes only a clear no as one", async () => {
    const reply = async (status: number, code: string) => connect(() => json({ code, message: "m" }, status)).server.insert("stool_logs", base).catch((error: unknown) => error);
    expect(await reply(409, "23505")).toBeInstanceOf(RefusedError);
    expect(await reply(400, "23514")).toBeInstanceOf(RefusedError);
    for (const [status, code] of [[401, "PGRST301"], [429, "x"], [503, "PGRST001"]] as const) {
      expect(await reply(status, code)).toBeInstanceOf(UnreachableError);
      expect(await reply(status, code)).not.toBeInstanceOf(StuckError);
    }
    expect(await reply(500, "XX000")).toBeInstanceOf(StuckError);
  });

  it("loads page after page, and refuses a list that isn't complete", async () => {
    const rows = Array.from({ length: 1500 }, (_, i) => ({ id: String(i) }));
    const pages = (total: number) => ({ url }: { url: URL }) => {
      const from = Number(url.searchParams.get("offset"));
      return json(rows.slice(from, from + 1000), 200, { "content-range": `${from}-${from + 999}/${total}` });
    };
    expect(await connect(pages(1500)).server.all("me", "stool_logs")).toHaveLength(1500);
    await expect(connect(pages(1600)).server.all("me", "stool_logs")).rejects.toThrow(UnreachableError);
  });
});
