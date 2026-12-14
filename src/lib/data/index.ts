import "server-only";
import { countsForChallenge } from "@/lib/domain/filters";
import type { Db } from "@/lib/domain/types";
import { createLocalRepo } from "./local";
import type { Repo } from "./repo";
import { createSupabaseRepo } from "./supabase";

let cached: Repo | null = null;

/** Supabase si les variables sont là, sinon le fichier local de développement. */
export function getRepo(): Repo {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  cached = url && key ? createSupabaseRepo(url, key) : createLocalRepo();
  return cached;
}

/** Données prêtes pour les pages : seules les games qui comptent pour le challenge. */
export async function loadDb(): Promise<Db> {
  const db = await getRepo().load();
  const { startAt, endAt } = db.challenge;
  return {
    ...db,
    games: db.games.filter((g) =>
      countsForChallenge({ queue: g.queue, startMs: Date.parse(g.startedAt), durationS: g.durationS, earlySurrender: g.remake }, startAt, endAt),
    ),
  };
}
