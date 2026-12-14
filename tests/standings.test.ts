import { describe, expect, it } from "vitest";
import { compareStandings, computeStandings, currentStreak, longestStreaks } from "@/lib/domain/standings";
import { parisLocalToUtc, utcToParisLocal } from "@/lib/domain/time";
import type { Db, Player, PlayerGame } from "@/lib/domain/types";

const player = (id: string): Player => ({ id, slug: id, riotName: id, riotTag: "EUW", puuid: null, role: "MID", color: "#fff", active: true, profileIconId: null });
const row = (id: string, score: number, winrate: number, games: number) => ({ player: player(id), score, winrate, games });

describe("départage", () => {
  it("plus de LP d'abord", () => {
    expect([row("a", 1200, 0.4, 10), row("b", 1300, 0.3, 30)].sort(compareStandings)[0].player.id).toBe("b");
  });
  it("égalité de LP : meilleur winrate", () => {
    expect([row("a", 1200, 0.5, 10), row("b", 1200, 0.6, 30)].sort(compareStandings)[0].player.id).toBe("b");
  });
  it("égalité de LP et winrate : le moins de games", () => {
    expect([row("a", 1200, 0.5, 20), row("b", 1200, 0.5, 10)].sort(compareStandings)[0].player.id).toBe("b");
  });
});

const g = (id: string, win: boolean, startedAt: string): PlayerGame => ({
  playerId: "a", matchId: id, startedAt, durationS: 1500, queue: 420, remake: false, champion: "Ahri", championId: 103,
  role: "MID", kills: 1, deaths: 1, assists: 1, cs: 150, win, lpDelta: null, lpApprox: false, lpStatus: "done",
});

describe("séries", () => {
  const games = [g("1", true, "2026-12-20T10:00:00Z"), g("2", true, "2026-12-20T11:00:00Z"), g("3", false, "2026-12-20T12:00:00Z"), g("4", false, "2026-12-20T13:00:00Z"), g("5", false, "2026-12-20T14:00:00Z")];
  it("série en cours", () => expect(currentStreak(games)).toEqual({ kind: "L", count: 3 }));
  it("meilleure et pire série", () => expect(longestStreaks(games)).toEqual({ bestWin: 2, worstLoss: 3 }));
});

describe("classement complet", () => {
  const db: Db = {
    challenge: { name: "t", startAt: "2026-12-19T17:00:00Z", endAt: "2026-12-24T17:00:00Z", prize: "", rules: "" },
    players: [player("a"), player("b"), player("c")],
    snapshots: [
      { playerId: "a", takenAt: "2026-12-19T16:00:00Z", tier: "GOLD", rank: "IV", lp: 0, wins: 0, losses: 0, score: 1200 },
      { playerId: "a", takenAt: "2026-12-20T12:00:00Z", tier: "GOLD", rank: "III", lp: 10, wins: 3, losses: 1, score: 1310 },
      { playerId: "b", takenAt: "2026-12-19T16:00:00Z", tier: "GOLD", rank: "III", lp: 0, wins: 0, losses: 0, score: 1300 },
      { playerId: "c", takenAt: "2026-12-19T16:00:00Z", tier: null, rank: null, lp: 0, wins: 0, losses: 0, score: null },
    ],
    games: [g("1", true, "2026-12-20T10:00:00Z"), { ...g("2", false, "2026-12-20T11:00:00Z"), playerId: "c" }],
    adjustments: [{ id: "x", playerId: "b", value: -50, reason: "AFK", createdAt: "2026-12-20T09:00:00Z" }],
    live: [],
  };
  const s = computeStandings(db, Date.parse("2026-12-20T15:00:00Z"));
  it("ordonne par score avec corrections", () => expect(s.map((x) => x.player.id)).toEqual(["a", "b", "c"]));
  it("gain depuis le début", () => expect(s[0].gain).toBe(110));
  it("correction appliquée et comptée", () => expect(s[1]).toMatchObject({ score: 1250, adjustmentTotal: -50 }));
  it("placement affiché avec score 0", () => expect(s[2]).toMatchObject({ inPlacement: true, score: 0, rankText: "En placement (1/5)" }));
  it("progression depuis hier", () => {
    expect(s[0].previousPosition).toBe(2);
    expect(s[1].previousPosition).toBe(1);
  });
});

describe("heure de Paris", () => {
  it("hiver (UTC+1)", () => expect(parisLocalToUtc("2026-12-20T18:00")).toBe("2026-12-20T17:00:00.000Z"));
  it("été (UTC+2)", () => expect(parisLocalToUtc("2026-07-14T18:00")).toBe("2026-07-14T16:00:00.000Z"));
  it("aller-retour", () => expect(utcToParisLocal("2026-12-20T17:00:00.000Z")).toBe("2026-12-20T18:00"));
});
