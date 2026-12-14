import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "soloq-"));
process.env.LOCAL_DB_PATH = path.join(dir, "db.json");
delete process.env.SUPABASE_URL;
process.env.RIOT_API_KEY = "RGAPI-test";

const now = Date.now();
const start = new Date(now - 3600_000).toISOString();
const gameStart = now - 40 * 60_000;
let league = { queueType: "RANKED_SOLO_5x5", tier: "GOLD", rank: "IV", leaguePoints: 0, wins: 10, losses: 10, hotStreak: false };
const calls: string[] = [];

const fakeRiot = async (input: RequestInfo | URL) => {
  const url = new URL(String(input));
  calls.push(url.pathname);
  const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
  if (url.hostname === "ddragon.leagueoflegends.com") return new Response("{}", { status: 404 });
  if (url.pathname.startsWith("/lol/league/v4/entries/by-puuid/")) return ok([league]);
  if (url.pathname.endsWith("/ids")) return ok(["EUW1_1"]);
  if (url.pathname === "/lol/match/v5/matches/EUW1_1")
    return ok({
      metadata: { matchId: "EUW1_1", participants: ["P1"] },
      info: {
        gameStartTimestamp: gameStart, gameCreation: gameStart, gameDuration: 1800, queueId: 420,
        participants: [{ puuid: "P1", riotIdGameName: "Tom", riotIdTagline: "EUW", championName: "Ahri", championId: 103, teamId: 100, teamPosition: "MIDDLE", kills: 7, deaths: 2, assists: 9, totalMinionsKilled: 200, neutralMinionsKilled: 4, win: true }],
      },
    });
  if (url.pathname.startsWith("/lol/spectator/")) return new Response("{}", { status: 404 });
  return new Response("{}", { status: 500 });
};

describe("synchro de bout en bout (fausse API Riot)", () => {
  beforeAll(async () => {
    vi.stubGlobal("fetch", fakeRiot);
    const { getRepo } = await import("@/lib/data");
    const repo = getRepo();
    await repo.reset(
      {
        challenge: { name: "t", startAt: start, endAt: new Date(now + 4 * 86400_000).toISOString(), prize: "", rules: "" },
        players: [{ id: "p1", slug: "tom", riotName: "Tom", riotTag: "EUW", puuid: "P1", role: "MID", color: "#fff", active: true, profileIconId: null }],
        snapshots: [{ playerId: "p1", takenAt: new Date(now - 2 * 3600_000).toISOString(), tier: "GOLD", rank: "IV", lp: 0, wins: 10, losses: 10, score: 1200 }],
        games: [], adjustments: [], live: [],
      },
      [],
    );
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true, force: true });
  });

  it("attend si la ligue n'a pas encore compté la game", async () => {
    const { runSync } = await import("@/lib/riot/sync");
    const r = await runSync({ force: true });
    expect(r.status).toBe("ok");
    const { loadDb } = await import("@/lib/data");
    const db = await loadDb();
    expect(db.games).toHaveLength(1);
    expect(db.games[0].lpStatus).toBe("pending");
  });

  it("attribue les LP exacts quand la ligue a bougé, sans retélécharger le match", async () => {
    league = { ...league, leaguePoints: 22, wins: 11 };
    calls.length = 0;
    const { runSync } = await import("@/lib/riot/sync");
    const r = await runSync({ force: true });
    expect(r.status).toBe("ok");
    expect(calls).not.toContain("/lol/match/v5/matches/EUW1_1");
    const { loadDb } = await import("@/lib/data");
    const db = await loadDb();
    expect(db.games[0]).toMatchObject({ lpDelta: 22, lpApprox: false, lpStatus: "done" });
    expect(db.snapshots.at(-1)).toMatchObject({ score: 1222 });
  });

  it("clé expirée → synchro en erreur avec un message clair", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 403 }));
    const { runSync } = await import("@/lib/riot/sync");
    const r = await runSync({ force: true });
    expect(r.status).toBe("error");
    expect(r.message).toMatch(/Clé Riot expirée/);
    vi.stubGlobal("fetch", fakeRiot);
  });
});
