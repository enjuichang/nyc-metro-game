import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (jar[n] ? { value: jar[n] } : undefined) }) }));
import { archiveDays, isOpen } from "./archive";
import { dayCookieName, sign, type AttemptState } from "./attempt";
import { dailyAnswerId, playedLate } from "./daily";

const jar: Record<string, string> = {};
const at = (iso: string) => Date.parse(iso);
const round = (d: string, s: string, more: Partial<AttemptState> = {}): AttemptState => ({ v: 1, r: "nyc", d, k: 1, g: [], f: false, s: at(s), ...more });

describe("which days are open", () => {
  it("opens today and the 7 days before it, and nothing else", () => {
    expect(isOpen("nyc", "2027-01-01", "2027-01-01")).toBe(true);
    expect(isOpen("nyc", "2026-12-25", "2027-01-01")).toBe(true);
    expect(isOpen("nyc", "2026-12-24", "2027-01-01")).toBe(false);
    expect(isOpen("nyc", "2027-01-02", "2027-01-01")).toBe(false);
  });
  it("has nothing before puzzle #1", () => {
    expect(isOpen("nyc", "2026-11-30", "2026-12-03")).toBe(false);
  });
});

describe("late rounds", () => {
  it("counts a round started on its own day, New York time", () => {
    // 11:30 pm on Dec 31 in New York is already Jan 1 in UTC.
    expect(playedLate(round("2026-12-31", "2027-01-01T04:30:00Z", { f: true, e: at("2027-01-01T05:10:00Z") }))).toBe(false);
  });
  it("doesn't count one started after midnight, or left open for more than a day", () => {
    expect(playedLate(round("2026-12-31", "2027-01-01T05:01:00Z"))).toBe(true);
    expect(playedLate(round("2026-12-31", "2026-12-31T15:00:00Z", { f: true, e: at("2027-01-03T15:00:00Z") }))).toBe(true);
  });
});

it("lists days without naming a station the player hasn't finished", async () => {
  vi.useFakeTimers({ now: at("2027-01-01T17:00:00Z") });
  const answer = dailyAnswerId("nyc", "2026-12-30");
  jar[dayCookieName("nyc", "2026-12-30")] = sign(round("2026-12-30", "2027-01-01T16:00:00Z", { g: [answer], f: true, e: at("2027-01-01T16:05:00Z") }));
  jar[dayCookieName("nyc", "2026-12-29")] = sign(round("2026-12-29", "2027-01-01T16:00:00Z"));
  const days = await archiveDays("nyc");
  vi.useRealTimers();
  expect(days.map((d) => d.status)).toEqual(["new", "new", "finished", "started", "new", "new", "new", "new"]);
  expect(days.filter((d) => d.result).map((d) => d.date)).toEqual(["2026-12-30"]);
  expect(days[2]).toMatchObject({ late: true, result: { score: 5000, solved: true, hintsUsed: 1 } });
  expect(days[7]).toMatchObject({ date: "2026-12-25", lastDay: true });
});
