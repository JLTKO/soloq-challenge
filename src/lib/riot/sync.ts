import "server-only";
import { getRepo } from "@/lib/data";
import type { Repo } from "@/lib/data/repo";
import { countsForChallenge } from "@/lib/domain/filters";
import { attributeLp, snapshotAt } from "@/lib/domain/lp";
import type { Db, Player, PlayerGame, Snapshot, SyncLogEntry } from "@/lib/domain/types";
import { getChampionNames, getDdragonVersion } from "@/lib/ddragon";
import { createRiotClient, RiotBudgetError, RiotKeyError, RiotRateLimitError, type RiotClient } from "./client";
import { sameSnapshot, toSnapshot, toStoredMatch } from "./mapping";

/** Après la fin, on continue un peu pour attribuer les LP des dernières games. */
const AFTER_END_GRACE_MS = 2 * 3600_000;
/** Deux synchros ne tournent jamais en même temps (pg_cron + bouton admin). */
const LOCK_MS = 2 * 60_000;
/** Pas plus de N nouveaux matchs téléchargés par joueur et par synchro (le reste au passage suivant). */
const MAX_NEW_MATCHES_PER_PLAYER = 8;

export type SyncResult = Pick<SyncLogEntry, "status" | "requests" | "message">;

export async function runSync(opts: { force?: boolean } = {}): Promise<SyncResult> {
  const repo = getRepo();
  const recent = await repo.listSyncLog(1);
  if (!opts.force && recent[0]?.status === "running" && Date.now() - Date.parse(recent[0].startedAt) < LOCK_MS) {
    return { status: "skipped", requests: 0, message: "Une synchro tourne déjà." };
  }
  const log = await repo.startSync();
  const apiKey = process.env.RIOT_API_KEY;
  if (!apiKey) {
    const r: SyncResult = { status: "error", requests: 0, message: "RIOT_API_KEY manquante : ajoute la clé Riot dans les variables d'environnement." };
    await repo.finishSync(log.id, { ...r, endedAt: new Date().toISOString() });
    return r;
  }
  const riot = createRiotClient({ apiKey });
  const problems: string[] = [];
  let fatal: string | null = null;
  try {
    const db = await repo.load();
    const known = await repo.knownMatchIds();
    const players = db.players.filter((p) => p.active && p.puuid);
    const version = await getDdragonVersion();
    const champNames = await getChampionNames(version);
    for (const player of players) {
      try {
        await syncPlayer({ repo, riot, db, player, known, champNames, now: Date.now() });
      } catch (e) {
        if (e instanceof RiotKeyError || e instanceof RiotRateLimitError || e instanceof RiotBudgetError) throw e;
        problems.push(`${player.riotName} : ${(e as Error).message}`);
      }
    }
  } catch (e) {
    fatal = (e as Error).message;
  }
  const result: SyncResult = fatal
    ? { status: fatal.includes("Budget") ? "partial" : "error", requests: riot.used, message: fatal }
    : problems.length
      ? { status: "partial", requests: riot.used, message: problems.join(" · ") }
      : { status: "ok", requests: riot.used, message: null };
  await repo.finishSync(log.id, { ...result, endedAt: new Date().toISOString() });
  return result;
}

interface Ctx {
  repo: Repo;
  riot: RiotClient;
  db: Db;
  player: Player;
  known: Set<string>;
  champNames: Record<number, string>;
  now: number;
}

async function syncPlayer({ repo, riot, db, player, known, champNames, now }: Ctx) {
  const puuid = player.puuid!;
  const { startAt, endAt } = db.challenge;
  const start = startAt ? Date.parse(startAt) : null;
  const end = endAt ? Date.parse(endAt) : null;
  const running = start !== null && now >= start && (end === null || now < end);
  const ended = end !== null && now >= end;
  const mySnaps = db.snapshots.filter((s) => s.playerId === player.id);
  const myGames = db.games.filter((g) => g.playerId === player.id);
  const counts = (g: PlayerGame) =>
    countsForChallenge({ queue: g.queue, startMs: Date.parse(g.startedAt), durationS: g.durationS, earlySurrender: g.remake }, startAt, endAt);
  const hasPending = () => myGames.some((g) => g.lpStatus === "pending" && counts(g));

  // Après la fin (+ délai de grâce), plus rien ne bouge : le classement est figé.
  if (ended && (now - end! > AFTER_END_GRACE_MS || !hasPending())) {
    if (db.live.some((l) => l.playerId === player.id)) await repo.setLive(player.id, null);
    return;
  }

  // 1. Nouvelles games depuis le début du challenge
  if (start !== null && now >= start) {
    const ids = await riot.matchIds(puuid, Math.floor(start / 1000), end ? Math.floor(end / 1000) : undefined);
    const fresh = ids.filter((id) => !known.has(id)).reverse().slice(0, MAX_NEW_MATCHES_PER_PLAYER); // les plus anciennes d'abord
    for (const id of fresh) {
      const m = await riot.match(id);
      if (!m) continue;
      const { match, games } = toStoredMatch(m, db.players);
      await repo.saveMatch(match, games);
      known.add(id);
      for (const g of games) {
        db.games.push(g);
        if (g.playerId === player.id) myGames.push(g);
      }
    }
  }

  // 2. Instantané league-v4 (enregistré seulement s'il a changé)
  const current = toSnapshot(player.id, await riot.leagueEntries(puuid), new Date(now).toISOString());
  const latest = snapshotAt(mySnaps, now);
  if (!sameSnapshot(latest, current)) {
    await repo.addSnapshot(current);
    db.snapshots.push(current);
    mySnaps.push(current);
  }

  // 3. Attribution des LP aux games en attente
  const pending = myGames.filter((g) => g.lpStatus === "pending" && counts(g)).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  if (pending.length) {
    const ref = snapshotAt(mySnaps, Date.parse(pending[0].startedAt) - 1);
    const out = attributeLp(ref, current as Snapshot, pending.map((g) => ({ matchId: g.matchId, startedAt: g.startedAt, durationS: g.durationS, win: g.win })), now);
    for (const a of out ?? []) {
      await repo.updateGameLp(player.id, a.matchId, { lpDelta: a.lpDelta, lpApprox: a.lpApprox, lpStatus: a.status });
      const g = myGames.find((x) => x.matchId === a.matchId);
      if (g) Object.assign(g, { lpDelta: a.lpDelta, lpApprox: a.lpApprox, lpStatus: a.status });
    }
  }

  // 4. En game en ce moment ? (spectator-v5), seulement pendant le challenge ou juste avant
  if (running || (start !== null && now >= start - 3600_000 && now < start)) {
    const live = await riot.activeGame(puuid);
    if (live && live.gameQueueConfigId === 420) {
      const me = live.participants.find((p) => p.puuid === puuid);
      await repo.setLive(player.id, {
        playerId: player.id,
        gameId: String(live.gameId),
        championId: me?.championId ?? 0,
        champion: me ? (champNames[me.championId] ?? null) : null,
        startedAt: live.gameStartTime > 0 ? new Date(live.gameStartTime).toISOString() : null,
        checkedAt: new Date(now).toISOString(),
      });
    } else if (db.live.some((l) => l.playerId === player.id)) {
      await repo.setLive(player.id, null);
    }
  } else if (db.live.some((l) => l.playerId === player.id)) {
    await repo.setLive(player.id, null);
  }
}

/** Inscription d'un joueur : Riot ID → PUUID, icône, et premier instantané. */
export async function registerPlayer(input: { riotName: string; riotTag: string; role: Player["role"]; color: string }) {
  const apiKey = process.env.RIOT_API_KEY;
  if (!apiKey) throw new Error("RIOT_API_KEY manquante : impossible de retrouver le PUUID.");
  const riot = createRiotClient({ apiKey, budget: 6 });
  const account = await riot.accountByRiotId(input.riotName, input.riotTag);
  if (!account) throw new Error(`Riot ID introuvable : ${input.riotName}#${input.riotTag}. Vérifie l'orthographe et le TAG.`);
  const summoner = await riot.summonerByPuuid(account.puuid).catch(() => null);
  const repo = getRepo();
  const db = await repo.load();
  if (db.players.some((p) => p.puuid === account.puuid)) throw new Error("Ce joueur est déjà inscrit.");
  const base = slugify(account.gameName) || "joueur";
  let slug = base;
  for (let i = 2; db.players.some((p) => p.slug === slug); i++) slug = `${base}-${i}`;
  const player = await repo.addPlayer({
    slug, riotName: account.gameName, riotTag: account.tagLine, puuid: account.puuid, role: input.role, color: input.color,
    active: true, profileIconId: summoner?.profileIconId ?? null,
  });
  const entries = await riot.leagueEntries(account.puuid).catch(() => null);
  if (entries) await repo.addSnapshot(toSnapshot(player.id, entries, new Date().toISOString()));
  return player;
}

export function slugify(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
