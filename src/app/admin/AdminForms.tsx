"use client";

import { useActionState, useTransition } from "react";
import type { Adjustment, Challenge, Player } from "@/lib/domain/types";
import { ROLES } from "@/lib/domain/types";
import { ROLE_FR } from "@/lib/labels";
import { utcToParisLocal } from "@/lib/domain/time";
import * as A from "./actions";

function Feedback({ state }: { state: A.ActionState }) {
  if (state.error) return <p className="notice err" role="alert">{state.error}</p>;
  if (state.ok) return <p className="notice ok" role="status">{state.ok}</p>;
  return null;
}

/** Liste déroulante UI SDK branchée sur un formulaire natif (name=…). */
function Select({ name, label, items, defaultValue, placeholder }: { name: string; label: string; items: { value: string; label: string }[]; defaultValue?: string; placeholder: string }) {
  return (
    <div className="field">
      <ui-select
        name={name}
        required=""
        ref={(el: HTMLElement | null) => {
          // React rend mal « default-value » à côté de « name » : on pose l'attribut nous-mêmes,
          // avant que UI SDK n'initialise l'élément.
          if (el && defaultValue && !el.hasAttribute("default-value")) el.setAttribute("default-value", defaultValue);
        }}
      >
        <ui-select-label className="label">{label}</ui-select-label>
        <ui-select-trigger>
          <button type="button">
            <ui-select-value placeholder={placeholder} />
          </button>
        </ui-select-trigger>
        <ui-select-content hidden>
          {items.map((i) => (
            <ui-select-item key={i.value} value={i.value} label={i.label}>{i.label}</ui-select-item>
          ))}
        </ui-select-content>
      </ui-select>
    </div>
  );
}

const roleItems = ROLES.map((r) => ({ value: r, label: ROLE_FR[r] }));

export function LoginForm() {
  const [state, action, pending] = useActionState(A.login, {});
  return (
    <form action={action} className="form" style={{ maxWidth: 360 }}>
      <div className="field">
        <label htmlFor="password">Mot de passe admin</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn" data-variant="solid" disabled={pending}>{pending ? "Vérification…" : "Se connecter"}</button>
      <Feedback state={state} />
    </form>
  );
}

export function ChallengeForm({ challenge }: { challenge: Challenge }) {
  const [state, action, pending] = useActionState(A.saveChallenge, {});
  return (
    <form action={action} className="form">
      <div className="field">
        <label htmlFor="c-name">Nom du challenge</label>
        <input id="c-name" name="name" defaultValue={challenge.name} required maxLength={80} />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="c-start">Début (heure de Paris)</label>
          <input id="c-start" name="start" type="datetime-local" defaultValue={challenge.startAt ? utcToParisLocal(challenge.startAt) : ""} />
          <span className="hint">Vide = « Date de début bientôt annoncée ».</span>
        </div>
        <div className="field">
          <label htmlFor="c-end">Fin (heure de Paris)</label>
          <input id="c-end" name="end" type="datetime-local" defaultValue={challenge.endAt ? utcToParisLocal(challenge.endAt) : ""} />
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}>
            <input type="checkbox" name="autoEnd" defaultChecked={!challenge.endAt} /> Calculer : début + 5 jours
          </label>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-prize">Lot du gagnant</label>
        <input id="c-prize" name="prize" defaultValue={challenge.prize} maxLength={80} />
      </div>
      <div className="field">
        <label htmlFor="c-rules">Règles</label>
        <textarea id="c-rules" name="rules" defaultValue={challenge.rules} />
      </div>
      <button className="btn" data-variant="solid" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
      <Feedback state={state} />
    </form>
  );
}

export function AddPlayerForm() {
  const [state, action, pending] = useActionState(A.addPlayer, {});
  return (
    <form action={action} className="form">
      <div className="form-row">
        <div className="field">
          <label htmlFor="p-id">Riot ID</label>
          <input id="p-id" name="riotId" placeholder="Pseudo#TAG" required autoComplete="off" />
        </div>
        <Select name="role" label="Rôle principal" items={roleItems} placeholder="Choisir" />
      </div>
      <div className="field" style={{ maxWidth: 160 }}>
        <label htmlFor="p-color">Couleur</label>
        <input id="p-color" name="color" type="color" defaultValue="#3B82F6" />
      </div>
      <button className="btn" data-variant="solid" disabled={pending}>{pending ? "Recherche du compte…" : "Ajouter le joueur"}</button>
      <Feedback state={state} />
    </form>
  );
}

export function PlayerRow({ player }: { player: Player }) {
  const [state, action, pending] = useActionState(A.updatePlayer, {});
  const [busy, start] = useTransition();
  return (
    <li style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ width: 14, height: 14, borderRadius: 4, background: player.color, flex: "none" }} aria-hidden="true" />
        <strong>{player.riotName}#{player.riotTag}</strong>
        <span className="muted" style={{ fontSize: 13 }}>{player.active ? ROLE_FR[player.role] : "retiré"}</span>
        {!player.puuid && <span className="notice warn" style={{ padding: "2px 8px" }}>sans PUUID</span>}
        <button
          type="button"
          className="btn"
          data-variant={player.active ? "danger" : undefined}
          style={{ marginLeft: "auto" }}
          disabled={busy}
          onClick={() => start(async () => void (await A.setPlayerActive(player.id, !player.active)))}
        >
          {player.active ? "Retirer" : "Réintégrer"}
        </button>
      </div>
      {player.active && (
        <form action={action} style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
          <input type="hidden" name="id" value={player.id} />
          <div style={{ minWidth: 150 }}>
            <Select name="role" label="Rôle" items={roleItems} defaultValue={player.role} placeholder="Rôle" />
          </div>
          <div className="field">
            <label htmlFor={`col-${player.id}`}>Couleur</label>
            <input id={`col-${player.id}`} name="color" type="color" defaultValue={player.color} style={{ width: 70 }} />
          </div>
          <button className="btn" disabled={pending}>Modifier</button>
          <Feedback state={state} />
        </form>
      )}
    </li>
  );
}

export function AdjustmentForm({ players }: { players: Player[] }) {
  const [state, action, pending] = useActionState(A.addAdjustment, {});
  return (
    <form action={action} className="form">
      <div className="form-row">
        <Select name="playerId" label="Joueur" items={players.map((p) => ({ value: p.id, label: p.riotName }))} placeholder="Choisir" />
        <div className="field">
          <label htmlFor="a-value">LP (+ ou −)</label>
          <input id="a-value" name="value" type="number" inputMode="numeric" step={1} min={-2000} max={2000} required placeholder="-30" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="a-reason">Motif (affiché publiquement)</label>
        <input id="a-reason" name="reason" required maxLength={200} placeholder="Ex. game jouée par quelqu'un d'autre" />
      </div>
      <button className="btn" data-variant="solid" disabled={pending}>Appliquer la correction</button>
      <Feedback state={state} />
    </form>
  );
}

export function AdjustmentRow({ a, name }: { a: Adjustment; name: string }) {
  const [busy, start] = useTransition();
  return (
    <li>
      <strong>{name}</strong>
      <span className={`delta ${a.value > 0 ? "up" : "down"}`}>{a.value > 0 ? "+" : "−"}{Math.abs(a.value)} LP</span>
      <span className="muted" style={{ flex: "1 1 160px" }}>{a.reason}</span>
      <button type="button" className="btn" data-variant="danger" disabled={busy} onClick={() => start(async () => void (await A.deleteAdjustment(a.id)))}>
        Annuler
      </button>
    </li>
  );
}

export function SyncButton() {
  const [state, action, pending] = useActionState(A.syncNow, {});
  return (
    <form action={action} className="form">
      <button className="btn" data-variant="solid" disabled={pending}>{pending ? "Synchro en cours…" : "Synchroniser maintenant"}</button>
      <Feedback state={state} />
    </form>
  );
}
