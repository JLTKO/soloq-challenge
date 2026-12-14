import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Adjustment, Challenge, Db, LiveGame, Player, PlayerGame, Snapshot, SyncLogEntry } from "@/lib/domain/types";
import { DEFAULT_CHALLENGE, type Repo, type StoredMatch } from "./repo";

/* Correspondance lignes SQL ⇄ objets du domaine */
type Row = Record<string, unknown>;
const s = (v: unknown) => v as string;
const n = (v: unknown) => v as number;

const toPlayer = (r: Row): Player => ({
  id: s(r.id), slug: s(r.slug), riotName: s(r.riot_name), riotTag: s(r.riot_tag), puuid: (r.puuid as string) ?? null,
  role: r.role as Player["role"], color: s(r.color), active: Boolean(r.active), profileIconId: (r.profile_icon_id as number) ?? null,
});
const fromPlayer = (p: Partial<Omit<Player, "id">>): Row => {
  const r: Row = {};
  if (p.slug !== undefined) r.slug = p.slug;
  if (p.riotName !== undefined) r.riot_name = p.riotName;
  if (p.riotTag !== undefined) r.riot_tag = p.riotTag;
  if (p.puuid !== undefined) r.puuid = p.puuid;
  if (p.role !== undefined) r.role = p.role;
  if (p.color !== undefined) r.color = p.color;
  if (p.active !== undefined) r.active = p.active;
  if (p.profileIconId !== undefined) r.profile_icon_id = p.profileIconId;
  return r;
};
const toSnapshot = (r: Row): Snapshot => ({
  playerId: s(r.player_id), takenAt: s(r.taken_at), tier: (r.tier as Snapshot["tier"]) ?? null, rank: (r.rank as Snapshot["rank"]) ?? null,
  lp: n(r.lp), wins: n(r.wins), losses: n(r.losses), score: (r.score as number) ?? null, hotStreak: Boolean(r.hot_streak),
});
const fromSnapshot = (x: Snapshot): Row => ({
  player_id: x.playerId, taken_at: x.takenAt, tier: x.tier, rank: x.rank, lp: x.lp, wins: x.wins, losses: x.losses, score: x.score, hot_streak: x.hotStreak ?? false,
});
const toGame = (r: Row): PlayerGame => {
  const m = r.matches as Row;
  return {
    playerId: s(r.player_id), matchId: s(r.match_id), startedAt: s(m.started_at), durationS: n(m.duration_s), queue: n(m.queue), remake: Boolean(m.remake),
    champion: s(r.champion), championId: n(r.champion_id), role: s(r.role), kills: n(r.kills), deaths: n(r.deaths), assists: n(r.assists), cs: n(r.cs),
    win: Boolean(r.win), lpDelta: (r.lp_delta as number) ?? null, lpApprox: Boolean(r.lp_approx), lpStatus: r.lp_status as PlayerGame["lpStatus"],
  };
};
const fromGame = (g: PlayerGame): Row => ({
  player_id: g.playerId, match_id: g.matchId, champion: g.champion, champion_id: g.championId, role: g.role, kills: g.kills, deaths: g.deaths,
  assists: g.assists, cs: g.cs, win: g.win, lp_delta: g.lpDelta, lp_approx: g.lpApprox, lp_status: g.lpStatus,
});
const fromMatch = (m: StoredMatch): Row => ({
  match_id: m.matchId, started_at: m.startedAt, duration_s: m.durationS, queue: m.queue, remake: m.remake, participants: m.participants, raw: m.raw ?? null,
});
const toChallenge = (r: Row | null): Challenge =>
  r ? { name: s(r.name), startAt: (r.start_at as string) ?? null, endAt: (r.end_at as string) ?? null, prize: s(r.prize), rules: s(r.rules) } : DEFAULT_CHALLENGE;
const toAdj = (r: Row): Adjustment => ({ id: s(r.id), playerId: s(r.player_id), value: n(r.value), reason: s(r.reason), createdAt: s(r.created_at) });
const toLive = (r: Row): LiveGame => ({
  playerId: s(r.player_id), gameId: s(r.game_id), championId: n(r.champion_id), champion: (r.champion as string) ?? null,
  startedAt: (r.started_at as string) ?? null, checkedAt: s(r.checked_at),
});
const toLog = (r: Row): SyncLogEntry => ({
  id: s(r.id), startedAt: s(r.started_at), endedAt: (r.ended_at as string) ?? null, status: r.status as SyncLogEntry["status"],
  requests: n(r.requests), message: (r.message as string) ?? null,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase : ${res.error.message}`);
  return res.data;
}

/** Supabase limite chaque requête à 1000 lignes : on pagine. */
async function selectAll(sb: SupabaseClient, table: string, columns: string, orderBy: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await sb.from(table).select(columns).order(orderBy).range(from, from + 999)) as unknown as Row[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

export function createSupabaseRepo(url: string, serviceKey: string): Repo {
  const sb = createClient(url, serviceKey, { auth: { persistSession: false } });
  return {
    kind: "supabase",
    async load(): Promise<Db> {
      const [challenge, players, snapshots, games, adjustments, live] = await Promise.all([
        sb.from("challenge").select("*").eq("id", 1).maybeSingle(),
        selectAll(sb, "players", "*", "created_at"),
        selectAll(sb, "rank_snapshots", "*", "id"),
        selectAll(sb, "player_matches", "*, matches!inner(started_at, duration_s, queue, remake)", "match_id"),
        selectAll(sb, "adjustments", "*", "created_at"),
        selectAll(sb, "live_games", "*", "player_id"),
      ]);
      return {
        challenge: toChallenge(check(challenge) as Row | null),
        players: players.map(toPlayer),
        snapshots: snapshots.map(toSnapshot),
        games: games.map(toGame),
        adjustments: adjustments.map(toAdj),
        live: live.map(toLive),
      };
    },
    async saveChallenge(c) {
      check(await sb.from("challenge").upsert({ id: 1, name: c.name, start_at: c.startAt, end_at: c.endAt, prize: c.prize, rules: c.rules, updated_at: new Date().toISOString() }));
    },
    async addPlayer(p) {
      return toPlayer(check(await sb.from("players").insert(fromPlayer(p)).select().single()) as Row);
    },
    async updatePlayer(id, patch) {
      check(await sb.from("players").update(fromPlayer(patch)).eq("id", id));
    },
    async deletePlayer(id) {
      check(await sb.from("players").delete().eq("id", id));
    },
    async addSnapshot(x) {
      check(await sb.from("rank_snapshots").insert(fromSnapshot(x)));
    },
    async knownMatchIds() {
      return new Set((await selectAll(sb, "matches", "match_id", "match_id")).map((r) => s(r.match_id)));
    },
    async saveMatch(m, games) {
      check(await sb.from("matches").upsert(fromMatch(m)));
      if (games.length) check(await sb.from("player_matches").upsert(games.map(fromGame)));
    },
    async updateGameLp(playerId, matchId, u) {
      check(await sb.from("player_matches").update({ lp_delta: u.lpDelta, lp_approx: u.lpApprox, lp_status: u.lpStatus }).eq("player_id", playerId).eq("match_id", matchId));
    },
    async getMatch(id) {
      const r = check(await sb.from("matches").select("match_id, started_at, duration_s, queue, remake, participants").eq("match_id", id).maybeSingle()) as Row | null;
      return r ? { matchId: s(r.match_id), startedAt: s(r.started_at), durationS: n(r.duration_s), queue: n(r.queue), remake: Boolean(r.remake), participants: r.participants as StoredMatch["participants"] } : null;
    },
    async setLive(playerId, live) {
      if (!live) check(await sb.from("live_games").delete().eq("player_id", playerId));
      else check(await sb.from("live_games").upsert({ player_id: playerId, game_id: live.gameId, champion_id: live.championId, champion: live.champion, started_at: live.startedAt, checked_at: live.checkedAt }));
    },
    async addAdjustment(a) {
      check(await sb.from("adjustments").insert({ player_id: a.playerId, value: a.value, reason: a.reason, created_at: a.createdAt }));
    },
    async deleteAdjustment(id) {
      check(await sb.from("adjustments").delete().eq("id", id));
    },
    async startSync() {
      return toLog(check(await sb.from("sync_log").insert({ status: "running" }).select().single()) as Row);
    },
    async finishSync(id, p) {
      check(await sb.from("sync_log").update({ ended_at: p.endedAt, status: p.status, requests: p.requests, message: p.message }).eq("id", id));
    },
    async listSyncLog(limit) {
      return (check(await sb.from("sync_log").select("*").order("started_at", { ascending: false }).limit(limit)) as Row[]).map(toLog);
    },
    async reset(db, matches) {
      for (const t of ["player_matches", "matches", "rank_snapshots", "adjustments", "live_games", "sync_log", "players"]) {
        const key = t === "matches" ? "match_id" : t === "player_matches" || t === "live_games" ? "player_id" : "id";
        check(await sb.from(t).delete().not(key, "is", null));
      }
      await this.saveChallenge(db.challenge);
      const idMap = new Map<string, string>();
      for (const p of db.players) {
        const { id, ...rest } = p;
        idMap.set(id, (await this.addPlayer(rest)).id);
      }
      const pid = (id: string) => idMap.get(id)!;
      for (let i = 0; i < matches.length; i += 200) check(await sb.from("matches").upsert(matches.slice(i, i + 200).map(fromMatch)));
      const games = db.games.map((g) => fromGame({ ...g, playerId: pid(g.playerId) }));
      for (let i = 0; i < games.length; i += 500) check(await sb.from("player_matches").insert(games.slice(i, i + 500)));
      const snaps = db.snapshots.map((x) => fromSnapshot({ ...x, playerId: pid(x.playerId) }));
      for (let i = 0; i < snaps.length; i += 500) check(await sb.from("rank_snapshots").insert(snaps.slice(i, i + 500)));
      if (db.adjustments.length) check(await sb.from("adjustments").insert(db.adjustments.map((a) => ({ player_id: pid(a.playerId), value: a.value, reason: a.reason, created_at: a.createdAt }))));
      for (const l of db.live) await this.setLive(pid(l.playerId), l);
    },
  };
}
