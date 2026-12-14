export const TZ = "Europe/Paris";

/** Décalage (ms) de Paris par rapport à UTC à l'instant donné. */
function parisOffsetMs(atMs: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(atMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(atMs / 1000) * 1000;
}

/** "2026-12-20T18:00" (heure de Paris) → ISO UTC. */
export function parisLocalToUtc(local: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) throw new Error(`Date invalide : ${local}`);
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // deux passes pour tomber juste autour des changements d'heure
  let utc = naive - parisOffsetMs(naive);
  utc = naive - parisOffsetMs(utc);
  return new Date(utc).toISOString();
}

/** ISO UTC → "2026-12-20T18:00" en heure de Paris (pour <input type="datetime-local">). */
export function utcToParisLocal(iso: string): string {
  const ms = Date.parse(iso);
  const local = new Date(ms + parisOffsetMs(ms));
  return local.toISOString().slice(0, 16);
}

/** Minuit (heure de Paris) du jour contenant `atMs`, en epoch ms. */
export function parisMidnight(atMs: number): number {
  const local = utcToParisLocal(new Date(atMs).toISOString()).slice(0, 10);
  return Date.parse(parisLocalToUtc(`${local}T00:00`));
}

/** Clé de jour "YYYY-MM-DD" à Paris. */
export function parisDayKey(atMs: number): string {
  return utcToParisLocal(new Date(atMs).toISOString()).slice(0, 10);
}

export const CHALLENGE_DAYS = 5;
export function defaultEnd(startIso: string): string {
  return new Date(Date.parse(startIso) + CHALLENGE_DAYS * 86400_000).toISOString();
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "long" });
export const formatDateTime = (iso: string) => dateFmt.format(new Date(iso));
export const formatDay = (iso: string) => dayFmt.format(new Date(iso));

/** « 3 j 4 h », « 2 h 15 min », « 45 s » */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m > 0) return `${m} min`;
  return `${s} s`;
}

export function formatGameLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export type Phase = "unset" | "before" | "running" | "ended";
export function challengePhase(startAt: string | null, endAt: string | null, nowMs: number): Phase {
  if (!startAt) return "unset";
  if (nowMs < Date.parse(startAt)) return "before";
  if (endAt && nowMs >= Date.parse(endAt)) return "ended";
  return "running";
}
