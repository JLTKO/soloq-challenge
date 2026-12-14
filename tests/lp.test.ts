import { describe, expect, it } from "vitest";
import { attributeLp, rankedScoreAt, splitDelta, PENDING_TIMEOUT_MS } from "@/lib/domain/lp";
import type { Snapshot } from "@/lib/domain/types";

const snap = (score: number | null, wins: number, losses: number, takenAt = "2026-12-20T10:00:00Z"): Snapshot => ({
  playerId: "p",
  takenAt,
  tier: score === null ? null : "GOLD",
  rank: score === null ? null : "IV",
  lp: 0,
  wins,
  losses,
  score,
});
const game = (id: string, win: boolean, startedAt = "2026-12-20T10:05:00Z") => ({ matchId: id, win, startedAt });
const now = Date.parse("2026-12-20T10:20:00Z");

describe("attribution des LP aux games", () => {
  it("une seule game : écart exact", () => {
    expect(attributeLp(snap(1200, 10, 10), snap(1222, 11, 10), [game("a", true)], now)).toEqual([
      { matchId: "a", lpDelta: 22, lpApprox: false, status: "done" },
    ]);
  });
  it("une défaite avec rétrogradation garde le signe", () => {
    const r = attributeLp(snap(1205, 10, 10), snap(1186, 10, 11), [game("a", false)], now)!;
    expect(r[0].lpDelta).toBe(-19);
  });
  it("plusieurs games : somme exacte, marquées approximatives", () => {
    const pending = [game("a", true, "2026-12-20T10:05:00Z"), game("b", true, "2026-12-20T10:35:00Z"), game("c", false, "2026-12-20T11:05:00Z")];
    const r = attributeLp(snap(1200, 10, 10), snap(1221, 12, 11), pending, now)!;
    expect(r.map((x) => x.matchId)).toEqual(["a", "b", "c"]);
    expect(r.reduce((s, x) => s + x.lpDelta!, 0)).toBe(21);
    expect(r.every((x) => x.lpApprox)).toBe(true);
    expect(r[0].lpDelta!).toBeGreaterThan(0);
    expect(r[2].lpDelta!).toBeLessThan(0);
  });
  it("attend si la ligue n'a pas encore compté la game", () => {
    expect(attributeLp(snap(1200, 10, 10), snap(1200, 10, 10), [game("a", true)], now)).toBeNull();
  });
  it("le délai d'attente part de la fin de la game, pas de son début", () => {
    const longGame = { ...game("a", true), durationS: 40 * 60 };
    const justAfterEnd = Date.parse("2026-12-20T10:05:00Z") + 41 * 60_000;
    expect(attributeLp(snap(1200, 10, 10), snap(1200, 10, 10), [longGame], justAfterEnd)).toBeNull();
  });
  it("attribue quand même après le délai d'attente", () => {
    const late = Date.parse("2026-12-20T10:05:00Z") + PENDING_TIMEOUT_MS + 1;
    const r = attributeLp(snap(1200, 10, 10), snap(1200, 10, 10), [game("a", true)], late)!;
    expect(r[0]).toMatchObject({ lpDelta: 0, lpApprox: true });
  });
  it("placements : pas de LP attribués", () => {
    const r = attributeLp(snap(null, 0, 0), snap(null, 2, 1), [game("a", true)], now)!;
    expect(r[0]).toMatchObject({ status: "placement", lpDelta: null });
    const fin = attributeLp(snap(null, 3, 1), snap(900, 4, 1), [game("b", true)], now)!;
    expect(fin[0]).toMatchObject({ status: "placement", lpDelta: null });
  });
  it("splitDelta ne perd jamais de LP en arrondissant", () => {
    for (const delta of [-61, -7, 0, 1, 13, 47, 100]) {
      const games = [game("a", true), game("b", false), game("c", true), game("d", true)];
      expect(splitDelta(delta, games).reduce((s, x) => s + x.lpDelta!, 0)).toBe(delta);
    }
  });
});

describe("score de référence", () => {
  const snaps = [snap(null, 2, 1, "2026-12-19T10:00:00Z"), snap(900, 4, 1, "2026-12-19T12:00:00Z"), snap(950, 6, 2, "2026-12-20T09:00:00Z")];
  it("dernier instantané classé avant la date", () => expect(rankedScoreAt(snaps, Date.parse("2026-12-20T00:00:00Z"))).toBe(900));
  it("sinon premier classé (fin des placements)", () => expect(rankedScoreAt(snaps, Date.parse("2026-12-19T11:00:00Z"))).toBe(900));
  it("null si jamais classé", () => expect(rankedScoreAt([snaps[0]], Date.now())).toBeNull());
});
