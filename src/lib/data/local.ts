import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Db, SyncLogEntry } from "@/lib/domain/types";
import { DEFAULT_CHALLENGE, type Repo, type StoredMatch } from "./repo";

/** Stockage de développement : un fichier JSON (.data/db.json). Ne pas utiliser en production. */
interface FileShape extends Db {
  matches: StoredMatch[];
  syncLog: SyncLogEntry[];
}

export const LOCAL_DB_PATH = process.env.LOCAL_DB_PATH || path.join(process.cwd(), ".data", "db.json");

function empty(): FileShape {
  return { challenge: DEFAULT_CHALLENGE, players: [], snapshots: [], games: [], adjustments: [], live: [], matches: [], syncLog: [] };
}

let queue: Promise<unknown> = Promise.resolve();

async function read(): Promise<FileShape> {
  try {
    return { ...empty(), ...JSON.parse(await fs.readFile(LOCAL_DB_PATH, "utf8")) };
  } catch {
    return empty();
  }
}

/** Lecture-modification-écriture en série pour éviter les écritures concurrentes. */
function mutate<T>(fn: (db: FileShape) => T): Promise<T> {
  const run = queue.then(async () => {
    const db = await read();
    const out = fn(db);
    await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
    await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(db));
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

export function createLocalRepo(): Repo {
  return {
    kind: "local",
    async load() {
      const { challenge, players, snapshots, games, adjustments, live } = await read();
      return { challenge, players, snapshots, games, adjustments, live };
    },
    saveChallenge: (c) => mutate((db) => void (db.challenge = c)),
    addPlayer: (p) =>
      mutate((db) => {
        const player = { ...p, id: randomUUID() };
        db.players.push(player);
        return player;
      }),
    updatePlayer: (id, patch) => mutate((db) => void (db.players = db.players.map((p) => (p.id === id ? { ...p, ...patch } : p)))),
    deletePlayer: (id) =>
      mutate((db) => {
        db.players = db.players.filter((p) => p.id !== id);
        db.snapshots = db.snapshots.filter((s) => s.playerId !== id);
        db.games = db.games.filter((g) => g.playerId !== id);
        db.adjustments = db.adjustments.filter((a) => a.playerId !== id);
        db.live = db.live.filter((l) => l.playerId !== id);
      }),
    addSnapshot: (s) => mutate((db) => void db.snapshots.push(s)),
    knownMatchIds: async () => new Set((await read()).matches.map((m) => m.matchId)),
    saveMatch: (m, games) =>
      mutate((db) => {
        db.matches = db.matches.filter((x) => x.matchId !== m.matchId);
        db.matches.push({ ...m, raw: undefined });
        const keys = new Set(games.map((g) => `${g.playerId}:${g.matchId}`));
        db.games = db.games.filter((g) => !keys.has(`${g.playerId}:${g.matchId}`)).concat(games);
      }),
    updateGameLp: (playerId, matchId, u) =>
      mutate((db) => void (db.games = db.games.map((g) => (g.playerId === playerId && g.matchId === matchId ? { ...g, ...u } : g)))),
    getMatch: async (id) => (await read()).matches.find((m) => m.matchId === id) ?? null,
    setLive: (playerId, live) =>
      mutate((db) => {
        db.live = db.live.filter((l) => l.playerId !== playerId);
        if (live) db.live.push(live);
      }),
    addAdjustment: (a) => mutate((db) => void db.adjustments.push({ ...a, id: randomUUID() })),
    deleteAdjustment: (id) => mutate((db) => void (db.adjustments = db.adjustments.filter((a) => a.id !== id))),
    startSync: () =>
      mutate((db) => {
        const e: SyncLogEntry = { id: randomUUID(), startedAt: new Date().toISOString(), endedAt: null, status: "running", requests: 0, message: null };
        db.syncLog.unshift(e);
        db.syncLog = db.syncLog.slice(0, 200);
        return e;
      }),
    finishSync: (id, patch) => mutate((db) => void (db.syncLog = db.syncLog.map((e) => (e.id === id ? { ...e, ...patch } : e)))),
    listSyncLog: async (limit) => (await read()).syncLog.slice(0, limit),
    reset: (db, matches) =>
      mutate((cur) => {
        Object.assign(cur, db, { matches, syncLog: [] });
      }),
  };
}
