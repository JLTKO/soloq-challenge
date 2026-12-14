import { describe, expect, it } from "vitest";
import { computeRecords } from "@/lib/domain/stats";
import type { Player, PlayerGame } from "@/lib/domain/types";

const player = (id: string): Player => ({ id, slug: id, riotName: id, riotTag: "EUW", puuid: null, role: "MID", color: "#fff", active: true, profileIconId: null });
let n = 0;
const g = (playerId: string, win: boolean, over: Partial<PlayerGame> = {}): PlayerGame => ({
  playerId, matchId: `M${n++}`, startedAt: new Date(Date.parse("2026-12-20T12:00:00Z") + n * 3600_000).toISOString(), durationS: 1800, queue: 420, remake: false,
  champion: "Ahri", championId: 103, role: "MIDDLE", kills: 3, deaths: 3, assists: 3, cs: 180, win, lpDelta: win ? 20 : -20, lpApprox: false, lpStatus: "done", ...over,
});

describe("records", () => {
  const games = [
    g("a", true), g("a", true), g("a", true), g("a", false), g("a", true),
    g("b", false), g("b", false), g("b", false, { deaths: 14, champion: "Yasuo" }), g("b", true, { kills: 21, deaths: 0, assists: 4 }),
    g("b", true, { remake: true, deaths: 99 }),
  ];
  const recs = Object.fromEntries(computeRecords([player("a"), player("b")], games).map((r) => [r.id, r]));
  it("plus de games et meilleur winrate (5 games mini)", () => {
    expect(recs["most-games"].player?.id).toBe("a");
    expect(recs["winrate"]).toMatchObject({ value: "80 %" });
  });
  it("le plus tilté et meilleure série", () => {
    expect(recs["tilt"]).toMatchObject({ value: "3 défaites d'affilée" });
    expect(recs["tilt"].player?.id).toBe("b");
    expect(recs["win-streak"].player?.id).toBe("a");
  });
  it("records sur une game, remakes ignorés", () => {
    expect(recs["deaths"]).toMatchObject({ value: "14 morts", detail: "Yasuo" });
    expect(recs["kda"].value).toContain("(parfait)");
    expect(recs["kills"].player?.id).toBe("b");
  });
  it("champion le plus joué", () => expect(recs["champion"].value).toBe("Ahri"));
});
