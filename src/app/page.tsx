import { Countdown } from "@/components/Countdown";
import { Leaderboard } from "@/components/Leaderboard";
import { RulesDialog } from "@/components/RulesDialog";
import { IconTrophy } from "@/components/icons";
import { challengePhase, formatDateTime, formatDuration } from "@/lib/domain/time";
import { getLeaderboard, getVersion } from "@/lib/views";

export default async function Home() {
  const [data, version] = await Promise.all([getLeaderboard(), getVersion()]);
  const { challenge } = data;
  const now = Date.parse(data.generatedAt);
  const phase = challengePhase(challenge.startAt, challenge.endAt, now);
  const staleMin = data.lastSyncAt ? (now - Date.parse(data.lastSyncAt)) / 60000 : Infinity;
  const paused = phase === "running" && (staleMin > 15 || !data.syncOk);

  return (
    <>
      <section className="hero glass" aria-labelledby="titre-challenge">
        <div className="hero-top">
          <div>
            <h1 id="titre-challenge">{challenge.name}</h1>
            <p className="dates">
              {phase === "unset"
                ? "Date de début bientôt annoncée"
                : `Du ${formatDateTime(challenge.startAt!)} au ${formatDateTime(challenge.endAt!)} · 5 jours · EUW Solo/Duo`}
            </p>
          </div>
          <span className="prize">
            <IconTrophy /> {challenge.prize}
          </span>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <Countdown startAt={challenge.startAt} endAt={challenge.endAt} initialNow={now} />
            <div className="l">{phase === "before" ? "avant le début" : phase === "running" ? "avant la fin" : phase === "ended" ? "c'est fini" : "date à venir"}</div>
          </div>
          <div className="hero-stat">
            <div className="v num">{data.totalGames}</div>
            <div className="l">games jouées</div>
          </div>
          <div className="hero-stat">
            <div className="v num">{data.standings.length}</div>
            <div className="l">joueurs</div>
          </div>
        </div>
        <div className="hero-actions">
          <RulesDialog rules={challenge.rules} />
          <span className="status-chip" data-state={paused ? "paused" : "ok"}>
            <span className="dot" aria-hidden="true" />
            {paused
              ? "Synchro en pause"
              : phase === "before"
                ? `Le challenge commence dans ${formatDuration(Date.parse(challenge.startAt!) - now)}`
                : data.lastSyncAt
                  ? `Mis à jour il y a ${formatDuration(now - Date.parse(data.lastSyncAt))}`
                  : "Pas encore de données"}
          </span>
        </div>
      </section>
      <Leaderboard initial={data} version={version} />
    </>
  );
}
