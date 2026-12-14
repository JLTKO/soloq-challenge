import type { Player, Tier } from "@/lib/domain/types";
import { TIER_LABEL_FR } from "@/lib/domain/score";
import { championIcon, profileIcon, rankEmblem } from "@/lib/urls";

const initials = (name: string) =>
  name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

/** Avatar du joueur (icône d'invocateur) avec ses initiales en repli — ui-avatar. */
export function PlayerAvatar({ player, version, size = 40 }: { player: Player; version: string; size?: number }) {
  return (
    <ui-avatar style={{ width: size, height: size, borderRadius: size * 0.3 }}>
      {player.profileIconId != null && (
        <img src={profileIcon(version, player.profileIconId)} alt="" width={size} height={size} loading="lazy" decoding="async" />
      )}
      <ui-avatar-fallback style={{ background: player.color }}>{initials(player.riotName)}</ui-avatar-fallback>
    </ui-avatar>
  );
}

/** Emblème de rang (Community Dragon) avec un losange coloré en repli. */
export function RankEmblem({ tier, size = 28 }: { tier: Tier | null; size?: number }) {
  const label = tier ? TIER_LABEL_FR[tier] : "Non classé";
  return (
    <ui-avatar className="emblem" data-tier={tier ?? "NONE"} style={{ width: size, height: size }} role="img" aria-label={label}>
      {tier && <img src={rankEmblem(tier)} alt="" width={size} height={size} loading="lazy" decoding="async" />}
      <ui-avatar-fallback>
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path d="M12 2 21 9l-9 13L3 9Z" fill="currentColor" opacity={tier ? 0.9 : 0.35} />
          <path d="M12 2 21 9H3Z" fill="#fff" opacity="0.25" />
        </svg>
      </ui-avatar-fallback>
    </ui-avatar>
  );
}

/** Icône de champion (ui-avatar), bord vert/rouge selon le résultat. */
export function ChampIcon({ champion, version, result, size = 26, title }: { champion: string; version: string; result?: "W" | "L"; size?: number; title?: string }) {
  return (
    <ui-avatar className="champ" data-result={result} style={{ width: size, height: size }} title={title ?? champion} role="img" aria-label={title ?? champion}>
      <img src={championIcon(version, champion)} alt="" width={size} height={size} loading="lazy" decoding="async" />
      <ui-avatar-fallback className="champ-fallback">{champion.slice(0, 2)}</ui-avatar-fallback>
    </ui-avatar>
  );
}

export function Delta({ value, suffix = " LP", approx = false }: { value: number | null; suffix?: string; approx?: boolean }) {
  if (value === null) return <span className="delta zero">–</span>;
  const cls = value > 0 ? "up" : value < 0 ? "down" : "zero";
  const txt = `${value > 0 ? "+" : value < 0 ? "−" : "±"}${Math.abs(value)}${suffix}`;
  return (
    <span className={`delta ${cls}`}>
      {approx ? "≈ " : ""}
      {txt}
    </span>
  );
}

/** Barre de winrate — ui-meter. */
export function WinrateMeter({ wins, losses }: { wins: number; losses: number }) {
  const games = wins + losses;
  const pct = games ? Math.round((wins / games) * 100) : 0;
  return (
    <div className={`wr-cell${games && pct < 50 ? " wr low" : " wr"}`}>
      <span className="t num">{games ? `${pct} %` : "–"}</span>
      <ui-meter value={pct} min={0} max={100} aria-label={`Winrate ${pct} %`}>
        <ui-meter-track>
          <ui-meter-indicator style={{ width: `${pct}%` }} />
        </ui-meter-track>
      </ui-meter>
    </div>
  );
}
