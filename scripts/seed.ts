/**
 * Faux jeu de données : 6 joueurs fictifs, 5 jours de games, pour voir le site sans clé Riot.
 * Écrit dans Supabase si SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définies, sinon dans .data/db.json.
 * Usage : npm run seed
 */
import { getRepo } from "@/lib/data";
import { DEFAULT_CHALLENGE, type StoredMatch } from "@/lib/data/repo";
import { fromAbsoluteScore, toAbsoluteScore } from "@/lib/domain/score";
import type { Adjustment, Db, LiveGame, Participant, Player, PlayerGame, Role, Snapshot } from "@/lib/domain/types";

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261214);
const between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];

const CHAMPS: Record<string, number> = {
  Ahri: 103, Jinx: 222, LeeSin: 64, Thresh: 412, Darius: 122, Garen: 86, Lux: 99, Yasuo: 157, Kaisa: 145, Nautilus: 111,
  Vi: 254, Sett: 875, Orianna: 61, Ezreal: 81, Leona: 89, Graves: 104, Viego: 234, Sylas: 517, Caitlyn: 51, Lulu: 117,
  Aatrox: 266, Malphite: 54, Khazix: 121, Ekko: 245, MissFortune: 21, Morgana: 25, Teemo: 17, Zed: 238, Amumu: 32, Senna: 235,
};
const POOLS: Record<Role, string[]> = {
  TOP: ["Darius", "Garen", "Aatrox", "Malphite", "Sett", "Teemo"],
  JUNGLE: ["LeeSin", "Vi", "Graves", "Viego", "Khazix", "Amumu"],
  MID: ["Ahri", "Sylas", "Orianna", "Yasuo", "Zed", "Ekko"],
  ADC: ["Jinx", "Kaisa", "Ezreal", "Caitlyn", "MissFortune"],
  SUPPORT: ["Thresh", "Nautilus", "Leona", "Lulu", "Morgana", "Senna"],
};
const POS: Record<Role, string> = { TOP: "TOP", JUNGLE: "JUNGLE", MID: "MIDDLE", ADC: "BOTTOM", SUPPORT: "UTILITY" };
const RANDOM_NAMES = ["Kerozen", "Baguette Lover", "tiltproof", "Zzzzz", "NoFlashNoProblem", "Pyrrhus", "Le Comte", "smurfdetected", "ggwp", "Moustache", "Bonbon", "Mamie Gank", "Raclette", "Nyx", "Okami", "Brume"];

const PLAYERS: { name: string; tag: string; role: Role; color: string; skill: number; perDay: [number, number]; placed: number }[] = [
  { name: "Tom", tag: "EUW", role: "MID", color: "#3B82F6", skill: 0.56, perDay: [6, 11], placed: 1050 },
  { name: "Kiwi", tag: "0001", role: "JUNGLE", color: "#8B7CF6", skill: 0.53, perDay: [8, 14], placed: 980 },
  { name: "Lulu la Fée", tag: "FEE", role: "SUPPORT", color: "#F7C548", skill: 0.58, perDay: [3, 7], placed: 870 },
  { name: "Gromp", tag: "EUW", role: "TOP", color: "#EF4444", skill: 0.47, perDay: [7, 13], placed: 1110 },
  { name: "Pixel", tag: "ADC", role: "ADC", color: "#4FD1A5", skill: 0.51, perDay: [4, 9], placed: 920 },
  { name: "Le Dormeur", tag: "ZZZ", role: "SUPPORT", color: "#F472B6", skill: 0.5, perDay: [0, 1], placed: 800 },
];

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const now = Date.now();
  const start = now - (4 * 24 + 21) * 3600_000; // le challenge finit dans ~3 h
  const end = start + 5 * 86400_000;
  const db: Db = {
    challenge: { ...DEFAULT_CHALLENGE, name: "SoloQ Challenge entre potes", startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString() },
    players: [], snapshots: [], games: [], adjustments: [], live: [],
  };
  const matches: StoredMatch[] = [];
  let matchSeq = 7100000000;

  for (const [i, def] of PLAYERS.entries()) {
    const player: Player = {
      id: `seed-${i}`, slug: slugify(def.name), riotName: def.name, riotTag: def.tag, puuid: `fake-puuid-${i}`,
      role: def.role, color: def.color, active: true, profileIconId: [29, 588, 4568, 6, 3505, 1][i],
    };
    db.players.push(player);
    let wins = 0, losses = 0, score: number | null = null;
    const snap = (t: number) => {
      const r = score === null ? null : fromAbsoluteScore(score);
      const s: Snapshot = {
        playerId: player.id, takenAt: new Date(t).toISOString(), tier: r?.tier ?? null, rank: r?.rank ?? null, lp: r?.lp ?? 0, wins, losses,
        score: r ? toAbsoluteScore(r.tier, r.rank, r.lp) : null,
      };
      db.snapshots.push(s);
    };
    snap(start - 3600_000);
    let t = start + between(20, 90) * 60_000;
    let gameCount = 0;
    for (let day = 0; day < 5; day++) {
      const dayStart = start + day * 86400_000;
      const n = i === 5 ? (day < 3 ? 1 : 0) : between(def.perDay[0], def.perDay[1]);
      t = Math.max(t, dayStart + between(30, 240) * 60_000);
      for (let k = 0; k < n; k++) {
        const durationS = between(18 * 60, 38 * 60);
        if (t + durationS * 1000 > now - 5 * 60_000) break;
        const remake = rnd() < 0.02;
        const win = rnd() < def.skill + (score !== null && score > def.placed + 150 ? -0.06 : 0);
        const champion = rnd() < 0.7 ? POOLS[def.role][between(0, 2)] : pick(POOLS[def.role]);
        const matchId = `EUW1_${matchSeq++}`;
        const kills = between(0, win ? 14 : 9), deaths = between(win ? 0 : 3, win ? 7 : 13), assists = between(1, def.role === "SUPPORT" ? 22 : 12);
        const cs = def.role === "SUPPORT" ? between(15, 50) : def.role === "JUNGLE" ? between(120, 200) : between(150, 280);
        const realDuration = remake ? between(150, 250) : durationS;
        const participants: Participant[] = [];
        const myTeam = rnd() < 0.5 ? 100 : 200;
        const roles: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
        for (const team of [100, 200]) {
          for (const r of roles) {
            const isMe = team === myTeam && r === def.role;
            const teamWin = team === myTeam ? win : !win;
            participants.push({
              puuid: isMe ? player.puuid! : `other-${matchId}-${team}-${r}`,
              riotId: isMe ? `${def.name}#${def.tag}` : `${pick(RANDOM_NAMES)}#${between(1000, 9999)}`,
              champion: isMe ? champion : pick(POOLS[r]), teamId: team, role: POS[r],
              kills: isMe ? kills : between(0, 12), deaths: isMe ? deaths : between(0, 11), assists: isMe ? assists : between(0, 18),
              cs: isMe ? cs : r === "SUPPORT" ? between(15, 50) : between(120, 260), win: teamWin,
            });
          }
        }
        matches.push({ matchId, startedAt: new Date(t).toISOString(), durationS: realDuration, queue: 420, remake, participants });
        const game: PlayerGame = {
          playerId: player.id, matchId, startedAt: new Date(t).toISOString(), durationS: realDuration, queue: 420, remake,
          champion, championId: CHAMPS[champion], role: POS[def.role], kills, deaths, assists, cs, win,
          lpDelta: null, lpApprox: false, lpStatus: "done",
        };
        if (!remake) {
          gameCount++;
          if (win) wins++; else losses++;
          if (score === null) {
            game.lpStatus = "placement";
            if (gameCount === 5) score = def.placed + between(-40, 40);
          } else {
            const d = win ? between(17, 27) : -between(15, 24);
            const before: number = score;
            score = Math.max(0, score + d);
            game.lpDelta = score - before;
          }
        }
        db.games.push(game);
        t += realDuration * 1000;
        snap(t + 2 * 60_000);
        t += between(4, 40) * 60_000;
      }
    }
  }

  // Une correction d'admin, affichée publiquement
  const gromp = db.players.find((p) => p.slug === "gromp")!;
  const adj: Adjustment = { id: "seed-adj", playerId: gromp.id, value: -30, reason: "Une game jouée par son petit frère", createdAt: new Date(start + 2.5 * 86400_000).toISOString() };
  db.adjustments.push(adj);

  // Deux joueurs en game en ce moment
  for (const slug of ["tom", "kiwi"]) {
    const p = db.players.find((x) => x.slug === slug)!;
    const champ = POOLS[p.role][0];
    const live: LiveGame = { playerId: p.id, gameId: `${matchSeq++}`, championId: CHAMPS[champ], champion: champ, startedAt: new Date(now - between(4, 22) * 60_000).toISOString(), checkedAt: new Date(now).toISOString() };
    db.live.push(live);
  }

  // Instantané « maintenant » pour chacun (comme le ferait la synchro)
  for (const p of db.players) {
    const last = db.snapshots.filter((x) => x.playerId === p.id).at(-1)!;
    db.snapshots.push({ ...last, takenAt: new Date(now - 60_000).toISOString() });
  }

  const repo = getRepo();
  await repo.reset(db, matches);
  const log = await repo.startSync();
  await repo.finishSync(log.id, { endedAt: new Date().toISOString(), status: "ok", requests: 0, message: "Données de démonstration (npm run seed)" });
  const counted = db.games.filter((g) => !g.remake).length;
  console.log(`Seed OK (${repo.kind}) : ${db.players.length} joueurs, ${counted} games, ${db.snapshots.length} instantanés.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
