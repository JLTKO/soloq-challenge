import type {
  Adjustment, Challenge, Db, LiveGame, Participant, Player, PlayerGame, Snapshot, SyncLogEntry,
} from "@/lib/domain/types";

export interface StoredMatch {
  matchId: string;
  startedAt: string;
  durationS: number;
  queue: number;
  remake: boolean;
  participants: Participant[];
  raw?: unknown;
}

export type GameLpUpdate = Pick<PlayerGame, "lpDelta" | "lpApprox" | "lpStatus">;

/** Tout l'accès aux données passe par ici (Supabase en prod, fichier local en dev). */
export interface Repo {
  kind: "supabase" | "local";
  /** Toutes les données utiles aux pages (sans les données brutes des matchs). */
  load(): Promise<Db>;
  saveChallenge(c: Challenge): Promise<void>;
  addPlayer(p: Omit<Player, "id">): Promise<Player>;
  updatePlayer(id: string, patch: Partial<Omit<Player, "id">>): Promise<void>;
  deletePlayer(id: string): Promise<void>;
  addSnapshot(s: Snapshot): Promise<void>;
  knownMatchIds(): Promise<Set<string>>;
  saveMatch(m: StoredMatch, games: PlayerGame[]): Promise<void>;
  updateGameLp(playerId: string, matchId: string, u: GameLpUpdate): Promise<void>;
  getMatch(matchId: string): Promise<StoredMatch | null>;
  setLive(playerId: string, live: LiveGame | null): Promise<void>;
  addAdjustment(a: Omit<Adjustment, "id">): Promise<void>;
  deleteAdjustment(id: string): Promise<void>;
  startSync(): Promise<SyncLogEntry>;
  finishSync(id: string, patch: Partial<Omit<SyncLogEntry, "id">>): Promise<void>;
  listSyncLog(limit: number): Promise<SyncLogEntry[]>;
  /** Remplace tout (seed). */
  reset(db: Db, matches: StoredMatch[]): Promise<void>;
}

export const DEFAULT_RULES = `1. File Solo/Duo classée uniquement (serveur EUW).
2. Seules les games commencées pendant les 5 jours du challenge comptent.
3. Chacun joue sur son compte inscrit, personne d'autre ne joue dessus.
4. Pas de minimum ni de maximum de games.
5. Le classement se fait au rang + LP réels. En cas d'égalité : meilleur winrate, puis le moins de games jouées.
6. Les remakes ne comptent pas.
7. L'admin peut corriger un score en cas de souci ; le motif est affiché publiquement.
8. Le gagnant reçoit un skin.`;

export const DEFAULT_CHALLENGE: Challenge = {
  name: "SoloQ Challenge",
  startAt: null,
  endAt: null,
  prize: "Un skin pour le gagnant",
  rules: DEFAULT_RULES,
};
