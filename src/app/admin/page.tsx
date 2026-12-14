import type { Metadata } from "next";
import { getRepo } from "@/lib/data";
import { isAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/domain/time";
import { AddPlayerForm, AdjustmentForm, AdjustmentRow, ChallengeForm, LoginForm, PlayerRow, SyncButton } from "./AdminForms";
import { logout } from "./actions";

export const metadata: Metadata = { title: "Admin" };

const STATUS_FR = { ok: "OK", error: "Erreur", partial: "Partielle", skipped: "Ignorée", running: "En cours" } as const;

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <>
        <section className="page-head glass">
          <h1>Admin</h1>
          <p className="muted">Réservé à l&apos;organisateur.</p>
        </section>
        <section className="glass card-pad">
          <LoginForm />
        </section>
      </>
    );
  }
  const repo = getRepo();
  const [db, log] = await Promise.all([repo.load(), repo.listSyncLog(20)]);
  const lastError = log.find((l) => l.status === "error");
  const keyProblem = log[0]?.status === "error" && /Clé Riot|RIOT_API_KEY/.test(log[0].message ?? "");
  const activePlayers = db.players.filter((p) => p.active);
  const name = (id: string) => db.players.find((p) => p.id === id)?.riotName ?? "?";

  return (
    <>
      <section className="page-head glass" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1>Admin</h1>
          <p className="muted">
            Données : {repo.kind === "supabase" ? "Supabase" : "fichier local (.data/db.json, développement uniquement)"} · Clé Riot :{" "}
            {process.env.RIOT_API_KEY ? "présente" : "absente"} · Synchro auto : {process.env.SYNC_SECRET ? "secret configuré" : "SYNC_SECRET manquant"}
          </p>
        </div>
        <form action={logout}>
          <button className="btn">Se déconnecter</button>
        </form>
      </section>

      {keyProblem && <p className="notice err" role="alert">{log[0].message}</p>}

      <div className="admin-grid">
        <section className="glass card-pad" aria-labelledby="t-challenge">
          <h2 id="t-challenge" style={{ fontSize: "1.15rem", marginBottom: 14 }}>Challenge</h2>
          <ChallengeForm challenge={db.challenge} />
        </section>

        <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <section className="glass card-pad" aria-labelledby="t-players">
            <h2 id="t-players" style={{ fontSize: "1.15rem", marginBottom: 14 }}>Joueurs ({activePlayers.length})</h2>
            <AddPlayerForm />
            <ul className="list-plain" style={{ marginTop: 16 }}>
              {db.players.map((p) => <PlayerRow key={p.id} player={p} />)}
            </ul>
          </section>

          <section className="glass card-pad" aria-labelledby="t-adj">
            <h2 id="t-adj" style={{ fontSize: "1.15rem", marginBottom: 14 }}>Corriger un score</h2>
            {activePlayers.length ? <AdjustmentForm players={activePlayers} /> : <p className="muted">Ajoute d&apos;abord des joueurs.</p>}
            {db.adjustments.length > 0 && (
              <ul className="list-plain" style={{ marginTop: 16 }}>
                {db.adjustments.map((a) => <AdjustmentRow key={a.id} a={a} name={name(a.playerId)} />)}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="glass card-pad" aria-labelledby="t-sync" style={{ display: "grid", gap: 14 }}>
        <div className="section-title">
          <h2 id="t-sync">Synchronisation Riot</h2>
          <span className="muted" style={{ fontSize: 13 }}>automatique toutes les 3 min (pg_cron)</span>
        </div>
        <SyncButton />
        {lastError && !keyProblem && <p className="notice warn">Dernière erreur ({formatDateTime(lastError.startedAt)}) : {lastError.message}</p>}
        <div style={{ overflowX: "auto" }}>
          <table className="log-table">
            <caption className="sr-only">Journal des dernières synchros</caption>
            <thead>
              <tr><th scope="col">Début</th><th scope="col">Statut</th><th scope="col">Requêtes</th><th scope="col">Détail</th></tr>
            </thead>
            <tbody>
              {log.length === 0 && <tr><td colSpan={4} className="muted">Aucune synchro pour l&apos;instant.</td></tr>}
              {log.map((l) => (
                <tr key={l.id}>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>{formatDateTime(l.startedAt)}</td>
                  <td><span className={`status ${l.status}`}>{STATUS_FR[l.status]}</span></td>
                  <td className="num">{l.requests}</td>
                  <td className="muted">{l.message ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
