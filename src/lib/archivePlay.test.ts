import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { jar, rows, recorded } = vi.hoisted(() => ({ jar: new Map<string, string>(), rows: new Map<string, AttemptState>(), recorded: [] as string[] }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n) } : undefined), set: (n: string, v: string) => jar.set(n, v) }) }));
vi.mock("./supabase/session", () => ({
  currentUserId: async () => "u1",
  loadDailyState: async (_u: string, _r: string, d: string) => rows.get(d) ?? null,
  loadDailyStates: async () => [...rows.values()].sort((a, b) => (a.d < b.d ? 1 : -1)),
  saveDailyState: async (_u: string, s: AttemptState) => void rows.set(s.d, s),
}));
vi.mock("./supabase/record", () => ({ recordFinishedAttempt: async (_u: string, s: AttemptState) => void recorded.push(s.d) }));
import { POST } from "@/app/api/v1/daily/[region]/[action]/route";
import type { AttemptState } from "./attempt";
import { dailyAnswerId } from "./daily";

const call = async (action: string, body: object = {}) => {
  const res = await POST(new Request("http://x", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ region: "nyc", action }) });
  return { status: res.status, body: await res.json() };
};
const win = (date: string) => ({ date, complexId: dailyAnswerId("nyc", date) });

beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2027-01-01T17:00:00Z") }); jar.clear(); rows.clear(); recorded.length = 0; });
afterEach(() => vi.useRealTimers());

it("saves a signed-in player's late round but keeps it off the leaderboard", async () => {
  await call("start", { date: "2026-12-31" });
  expect((await call("guess", win("2026-12-31"))).body.result.solved).toBe(true);
  expect(rows.get("2026-12-31")?.f).toBe(true);
  expect(recorded).toEqual([]);
});

it("records today's round, whether it was opened from the daily or the archive", async () => {
  await call("start");
  await call("guess", win("2027-01-01"));
  expect(recorded).toEqual(["2027-01-01"]);
});

it("never shows an unfinished late round as today's puzzle", async () => {
  await call("start", { date: "2026-12-31" });
  expect((await call("start")).body.date).toBe("2027-01-01");
});

it("refuses future and closed days, but still shows an old finished one", async () => {
  expect((await call("start", { date: "2027-01-02" })).status).toBe(403);
  expect((await call("start", { date: "2026-12-10" })).status).toBe(403);
  const s = Date.parse("2026-12-10T17:00:00Z");
  rows.set("2026-12-10", { v: 1, r: "nyc", d: "2026-12-10", k: 1, g: [dailyAnswerId("nyc", "2026-12-10")], f: true, s, e: s + 1000 });
  expect((await call("start", { date: "2026-12-10" })).body.result.solved).toBe(true);
});
