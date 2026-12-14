import { kdaOf } from "./player";
import { longestStreaks } from "./standings";
import { parisDayKey } from "./time";
import type { Player, PlayerGame } from "./types";

export interface Trophy {
  id: string;
  emoji: string;
  title: string;
  player: Player | null;
  value: string;
  detail?: string;
}

const MIN_GAMES_WINRATE = 5;

function best<T>(items: T[], score: (x: T) => number): T | null {
  let b: T | null = null, bs = -Infinity;
  for (const x of items) {
    const s = score(x);
    if (s > bs) { b = x; bs = s; }
  }
  return b;
}

/** Records et trophées du challenge (games déjà filtrées sur la période, sans remakes). */
export function computeRecords(players: Player[], allGames: PlayerGame[]): Trophy[] {
  const active = players.filter((p) => p.active);
  const games = allGames.filter((g) => !g.remake && active.some((p) => p.id === g.playerId));
  const byPlayer = (id: string) => games.filter((g) => g.playerId === id);
  const pl = (id: string) => active.find((p) => p.id === id) ?? null;
  const out: Trophy[] = [];
  const push = (r: Omit<Trophy, "player"> & { player: Player | null }, ok: boolean) => ok && out.push(r);

  const most = best(active, (p) => byPlayer(p.id).length);
  push({ id: "most-games", emoji: "🎮", title: "Plus de games", player: most, value: `${most ? byPlayer(most.id).length : 0} games` }, !!most && byPlayer(most.id).length > 0);

  const eligible = active.filter((p) => byPlayer(p.id).length >= MIN_GAMES_WINRATE);
  const wr = (p: Player) => byPlayer(p.id).filter((g) => g.win).length / byPlayer(p.id).length;
  const bestWr = best(eligible, wr);
  push({ id: "winrate", emoji: "📈", title: "Meilleur winrate", player: bestWr, value: bestWr ? `${Math.round(wr(bestWr) * 100)} %` : "", detail: `${MIN_GAMES_WINRATE} games minimum` }, !!bestWr);

  const kdaGame = best(games, (g) => kdaOf(g.kills, g.deaths, g.assists) * 1000 + g.kills);
  push({ id: "kda", emoji: "🎯", title: "Meilleur KDA sur une game", player: kdaGame && pl(kdaGame.playerId),
    value: kdaGame ? (kdaGame.deaths === 0 ? `${kdaGame.kills}/0/${kdaGame.assists} (parfait)` : kdaOf(kdaGame.kills, kdaGame.deaths, kdaGame.assists).toFixed(2)) : "",
    detail: kdaGame ? `${kdaGame.champion}, ${kdaGame.kills}/${kdaGame.deaths}/${kdaGame.assists}` : undefined }, !!kdaGame);

  const streaks = active.map((p) => ({ p, ...longestStreaks(byPlayer(p.id)) }));
  const ws = best(streaks, (s) => s.bestWin);
  push({ id: "win-streak", emoji: "🔥", title: "Plus longue série de victoires", player: ws?.p ?? null, value: `${ws?.bestWin ?? 0} victoires` }, !!ws && ws.bestWin > 1);
  const ls = best(streaks, (s) => s.worstLoss);
  push({ id: "tilt", emoji: "🧊", title: "Le plus tilté", player: ls?.p ?? null, value: `${ls?.worstLoss ?? 0} défaites d'affilée` }, !!ls && ls.worstLoss > 1);

  // Gains et pertes par jour (heure de Paris), à partir des LP attribués aux games
  const days = new Map<string, { playerId: string; day: string; lp: number; games: number }>();
  for (const g of games) {
    const day = parisDayKey(Date.parse(g.startedAt));
    const k = `${g.playerId}|${day}`;
    const cur = days.get(k) ?? { playerId: g.playerId, day, lp: 0, games: 0 };
    cur.lp += g.lpDelta ?? 0;
    cur.games++;
    days.set(k, cur);
  }
  const dayList = [...days.values()];
  const fmtDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const bestDay = best(dayList, (d) => d.lp);
  push({ id: "best-day", emoji: "🚀", title: "Plus gros gain de LP en une journée", player: bestDay && pl(bestDay.playerId), value: `+${bestDay?.lp ?? 0} LP`, detail: bestDay ? fmtDay(bestDay.day) : undefined }, !!bestDay && bestDay.lp > 0);
  const worstDay = best(dayList, (d) => -d.lp);
  push({ id: "worst-day", emoji: "📉", title: "Pire journée", player: worstDay && pl(worstDay.playerId), value: `−${Math.abs(worstDay?.lp ?? 0)} LP`, detail: worstDay ? fmtDay(worstDay.day) : undefined }, !!worstDay && worstDay.lp < 0);
  const busiest = best(dayList, (d) => d.games);
  push({ id: "no-life", emoji: "🌙", title: "Plus de games en un jour", player: busiest && pl(busiest.playerId), value: `${busiest?.games ?? 0} games`, detail: busiest ? fmtDay(busiest.day) : undefined }, !!busiest && busiest.games > 1);

  const champCount = new Map<string, number>();
  for (const g of games) champCount.set(g.champion, (champCount.get(g.champion) ?? 0) + 1);
  const topChamp = best([...champCount.entries()], ([, n]) => n);
  push({ id: "champion", emoji: "⭐", title: "Champion le plus joué du groupe", player: null, value: topChamp ? topChamp[0] : "", detail: topChamp ? `${topChamp[1]} games` : undefined }, !!topChamp);

  const deaths = best(games, (g) => g.deaths);
  push({ id: "deaths", emoji: "💀", title: "Plus de morts sur une game", player: deaths && pl(deaths.playerId), value: `${deaths?.deaths ?? 0} morts`, detail: deaths?.champion }, !!deaths && deaths.deaths > 0);
  const kills = best(games, (g) => g.kills);
  push({ id: "kills", emoji: "⚔️", title: "Plus de kills sur une game", player: kills && pl(kills.playerId), value: `${kills?.kills ?? 0} kills`, detail: kills?.champion }, !!kills && kills.kills > 0);
  const farm = best(games.filter((g) => g.durationS >= 15 * 60), (g) => g.cs / (g.durationS / 60));
  push({ id: "farm", emoji: "🌾", title: "Meilleur farm (CS/min)", player: farm && pl(farm.playerId), value: farm ? `${(farm.cs / (farm.durationS / 60)).toFixed(1)} CS/min` : "", detail: farm?.champion }, !!farm);
  const longest = best(games, (g) => g.durationS);
  push({ id: "longest", emoji: "⏳", title: "Plus longue game", player: longest && pl(longest.playerId), value: longest ? `${Math.floor(longest.durationS / 60)} min` : "", detail: longest ? `${longest.champion}, ${longest.win ? "victoire" : "défaite"}` : undefined }, !!longest);
  return out;
}
