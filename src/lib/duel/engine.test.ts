import { describe, expect, it } from "vitest";
import { advance, createDuel, joinDuel, lockIn, touch, type DuelSettings, type DuelState } from "./engine";

const steps = () => 8;
// Fake geography: ids are "s<km>", distance is the difference of the numbers.
const judge = (g: string, a: string) => Math.abs(Number(g.slice(1)) - Number(a.slice(1)));
const T0 = 1_000_000;

// Most tests skip the clock-heavy disconnect rule; the reconnect tests turn it back on.
function started(settings: Partial<DuelSettings> = { graceSec: 1e9 }): DuelState {
  const d = createDuel({ id: "m", code: "ABC123", stations: ["s0", "s10", "s20", "s30", "s40"], host: { name: "A", tokenHash: "a" }, now: T0, settings });
  return joinDuel(d, { name: "B", tokenHash: "b" }, T0, steps);
}

describe("duel engine (doc 03)", () => {
  it("starts round 1 stage 1 when the second player joins", () => {
    const s = started();
    expect(s.status).toBe("playing");
    expect(s.round?.stage).toBe(1);
  });

  it("moves to the next stage with no penalty when nobody locks in", () => {
    const s = advance(started(), T0 + 30_000, judge, steps);
    expect(s.round?.stage).toBe(2);
    expect(s.round?.penalties).toEqual({ 0: 0, 1: 0 });
  });

  it("opens a 15 s window after the first lock-in and evaluates when it closes", () => {
    let s = lockIn(started(), 0, "s1", T0 + 1000, judge, steps);
    expect(s.round?.lockWindowEndsAt).toBe(T0 + 16_000);
    s = advance(s, T0 + 16_000, judge, steps);
    expect(s.round?.stage).toBe(2); // wrong guess → everyone gets the next hint
    expect(s.round?.penalties[0]).toBeGreaterThan(100);
    expect(s.round?.penalties[1]).toBe(0);
  });

  it("plays the worked example from doc 03 §4", () => {
    let s = started();
    s = advance(s, T0 + 30_000, judge, steps); // stage 2
    s = lockIn(s, 0, "s1.2", T0 + 31_000, judge, steps); // A wrong, 1.2 km
    s = advance(s, T0 + 46_000, judge, steps); // window closes → stage 3
    expect(s.round?.stage).toBe(3);
    s = lockIn(s, 1, "s0", T0 + 47_000, judge, steps); // B correct
    s = lockIn(s, 0, "s0", T0 + 50_000, judge, steps); // A correct within 15 s
    expect(s.status).toBe("reveal");
    const r = s.results[0].perSeat;
    expect(r[0].deduction).toBe(285 + 200); // doc rounds the penalty to 286
    expect(r[1].deduction).toBe(200);
  });

  it("charges the unsolved deduction after the final guess", () => {
    let s = started();
    for (let k = 0; k < 9; k++) s = advance(s, (s.round?.stageEndsAt ?? 0), judge, steps);
    expect(s.status).toBe("reveal");
    expect(s.results[0].perSeat[0].deduction).toBe(1500);
  });

  it("applies ×1.5 in round 4 and ends after 5 rounds", () => {
    let s = started();
    let now = T0;
    for (let round = 1; round <= 5; round++) {
      const ans = s.round!.answerId;
      s = lockIn(s, 0, ans, now + 1000, judge, steps);
      s = lockIn(s, 1, ans, now + 2000, judge, steps);
      now = s.revealEndsAt ?? now + 2000;
      if (round < 5) s = advance(s, now, judge, steps);
    }
    expect(s.status).toBe("finished");
    expect(s.players[0].points).toBe(5000);
    expect(s.winner).toBe(null);
  });

  it("knocks out a player at 0 points", () => {
    let s = started();
    s = { ...s, players: s.players.map((p) => ({ ...p, points: p.seat === 1 ? 100 : p.points })) };
    s = lockIn(s, 0, s.round!.answerId, T0 + 1000, judge, steps);
    s = advance(s, s.round!.stageEndsAt, judge, steps); // B never solves stage 1..8 + final
    for (let k = 0; k < 9 && s.status === "playing"; k++) s = advance(s, s.round!.stageEndsAt, judge, steps);
    expect(s.status).toBe("finished");
    expect(s.winner).toBe(0);
  });

  it("rejects a second lock-in in the same stage", () => {
    const s = lockIn(started(), 0, "s3", T0 + 1000, judge, steps);
    expect(() => lockIn(s, 0, "s4", T0 + 2000, judge, steps)).toThrow("already_locked");
  });

  it("rejects guessing the same wrong station twice in a round", () => {
    let s = lockIn(started(), 0, "s3", T0 + 1000, judge, steps);
    s = advance(s, T0 + 16_000, judge, steps);
    expect(() => lockIn(s, 0, "s3", T0 + 17_000, judge, steps)).toThrow("already_guessed");
  });

  it("forfeits the round of a player gone longer than 30 s, and the match on the 2nd time", () => {
    let s = started({});
    // A keeps polling, B vanishes.
    for (let t = T0 + 3000; t <= T0 + 31_000; t += 3000) s = touch(advance(s, t, judge, steps), 0, t);
    s = advance(s, T0 + 31_000, judge, steps);
    expect(s.round?.forfeited[1]).toBe(true);
    expect(s.disconnects[1]).toBe(1);
    // A solves: the round ends at once because B is out of it.
    s = lockIn(s, 0, s.round!.answerId, T0 + 32_000, judge, steps);
    expect(s.status).toBe("reveal");
    expect(s.results[0].perSeat[1].forfeited).toBe(true);
    expect(s.results[0].perSeat[1].deduction).toBe(1500);
    // Next round B is still gone: second disconnect ends the match.
    s = touch(s, 0, s.revealEndsAt!);
    s = advance(s, s.revealEndsAt!, judge, steps);
    s = advance(s, s.revealEndsAt ?? s.round!.stageEndsAt - 30_000 + 31_000, judge, steps);
    expect(s.status).toBe("finished");
    expect(s.endedBy).toBe("forfeit");
    expect(s.winner).toBe(0);
  });

  it("a player who comes back within the grace period keeps playing", () => {
    let s = started({});
    s = touch(s, 1, T0 + 25_000);
    s = touch(s, 0, T0 + 25_000);
    s = advance(s, T0 + 40_000, judge, steps);
    expect(s.round?.forfeited[1]).toBeUndefined();
    expect(s.disconnects).toEqual({ 0: 0, 1: 0 });
  });
});
