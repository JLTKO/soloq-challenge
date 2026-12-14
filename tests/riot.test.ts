import { describe, expect, it } from "vitest";
import { createRiotClient, RiotBudgetError, RiotKeyError, RiotRateLimitError } from "@/lib/riot/client";
import { sameSnapshot, toSnapshot, toStoredMatch } from "@/lib/riot/mapping";
import type { RiotMatch } from "@/lib/riot/client";
import type { Player } from "@/lib/domain/types";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const noSleep = async () => {};

describe("client Riot", () => {
  it("envoie la clé dans l'en-tête, jamais dans l'URL", async () => {
    let seen: Request | null = null;
    const riot = createRiotClient({ apiKey: "RGAPI-secret", sleep: noSleep, fetchImpl: async (url, init) => { seen = new Request(url as string, init); return json(200, []); } });
    await riot.leagueEntries("abc");
    expect(seen!.headers.get("X-Riot-Token")).toBe("RGAPI-secret");
    expect(seen!.url).not.toContain("RGAPI");
    expect(seen!.url).toBe("https://euw1.api.riotgames.com/lol/league/v4/entries/by-puuid/abc");
  });
  it("réessaie après un 429 en respectant Retry-After", async () => {
    const waits: number[] = [];
    let n = 0;
    const riot = createRiotClient({ apiKey: "k", sleep: async (ms) => void waits.push(ms), fetchImpl: async () => (n++ === 0 ? json(429, {}, { "Retry-After": "3" }) : json(200, ["EUW1_1"])) });
    expect(await riot.matchIds("p", 1700000000)).toEqual(["EUW1_1"]);
    expect(waits).toEqual([3000]);
  });
  it("abandonne si Retry-After est trop long", async () => {
    const riot = createRiotClient({ apiKey: "k", sleep: noSleep, fetchImpl: async () => json(429, {}, { "Retry-After": "90" }) });
    await expect(riot.leagueEntries("p")).rejects.toBeInstanceOf(RiotRateLimitError);
  });
  it("401/403 → message clair sur la clé", async () => {
    const riot = createRiotClient({ apiKey: "k", sleep: noSleep, fetchImpl: async () => json(403, {}) });
    await expect(riot.leagueEntries("p")).rejects.toThrow(/expire toutes les 24 h/);
    await expect(riot.leagueEntries("p")).rejects.toBeInstanceOf(RiotKeyError);
  });
  it("404 du spectateur = pas en game", async () => {
    const riot = createRiotClient({ apiKey: "k", sleep: noSleep, fetchImpl: async () => json(404, {}) });
    expect(await riot.activeGame("p")).toBeNull();
  });
  it("respecte le budget de requêtes", async () => {
    const riot = createRiotClient({ apiKey: "k", budget: 2, sleep: noSleep, fetchImpl: async () => json(200, []) });
    await riot.leagueEntries("a");
    await riot.leagueEntries("b");
    await expect(riot.leagueEntries("c")).rejects.toBeInstanceOf(RiotBudgetError);
  });
});

describe("conversion des réponses Riot", () => {
  it("league-v4 → instantané solo/duo", () => {
    const s = toSnapshot("p", [
      { queueType: "RANKED_FLEX_SR", tier: "DIAMOND", rank: "I", leaguePoints: 50, wins: 1, losses: 1, hotStreak: false },
      { queueType: "RANKED_SOLO_5x5", tier: "GOLD", rank: "II", leaguePoints: 45, wins: 20, losses: 18, hotStreak: true },
    ], "2026-12-20T10:00:00Z");
    expect(s).toMatchObject({ tier: "GOLD", rank: "II", lp: 45, score: 1445, wins: 20, losses: 18 });
  });
  it("pas d'entrée solo = en placement", () => {
    expect(toSnapshot("p", [], "2026-12-20T10:00:00Z")).toMatchObject({ tier: null, score: null });
  });
  it("détecte un instantané inchangé", () => {
    const a = toSnapshot("p", [{ queueType: "RANKED_SOLO_5x5", tier: "GOLD", rank: "II", leaguePoints: 45, wins: 1, losses: 1, hotStreak: false }], "x");
    expect(sameSnapshot(a, { ...a, takenAt: "y" })).toBe(true);
    expect(sameSnapshot(a, { ...a, lp: 46 })).toBe(false);
  });
  it("match-v5 → une ligne par joueur du challenge, remake repéré", () => {
    const player: Player = { id: "id1", slug: "tom", riotName: "Tom", riotTag: "EUW", puuid: "P1", role: "MID", color: "#fff", active: true, profileIconId: null };
    const part = (puuid: string, teamId: number, win: boolean, early = false) => ({
      puuid, riotIdGameName: puuid, riotIdTagline: "EUW", championName: "Ahri", championId: 103, teamId, teamPosition: "MIDDLE",
      kills: 5, deaths: 2, assists: 7, totalMinionsKilled: 180, neutralMinionsKilled: 12, win, gameEndedInEarlySurrender: early,
    });
    const m: RiotMatch = {
      metadata: { matchId: "EUW1_42", participants: [] },
      info: { gameStartTimestamp: Date.parse("2026-12-20T20:00:00Z"), gameCreation: 0, gameDuration: 1712, queueId: 420, participants: [part("P1", 100, true), part("X", 200, false)] },
    };
    const { match, games } = toStoredMatch(m, [player]);
    expect(match).toMatchObject({ matchId: "EUW1_42", durationS: 1712, remake: false });
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({ playerId: "id1", cs: 192, win: true, lpStatus: "pending" });
    const remake = toStoredMatch({ ...m, info: { ...m.info, gameDuration: 1712, participants: [part("P1", 100, false, true)] } }, [player]);
    expect(remake.match.remake).toBe(true);
    expect(remake.games[0].lpStatus).toBe("done");
  });
});
