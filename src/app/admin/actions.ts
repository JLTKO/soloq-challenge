"use server";

import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { checkPassword, closeSession, openSession, requireAdmin } from "@/lib/auth";
import { defaultEnd, parisLocalToUtc } from "@/lib/domain/time";
import { ROLES, type Role } from "@/lib/domain/types";
import { registerPlayer, runSync } from "@/lib/riot/sync";

export interface ActionState {
  ok?: string;
  error?: string;
}

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function guard(fn: () => Promise<string>): Promise<ActionState> {
  try {
    await requireAdmin();
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function login(_: ActionState, f: FormData): Promise<ActionState> {
  if (!process.env.ADMIN_PASSWORD) return { error: "ADMIN_PASSWORD n'est pas défini dans les variables d'environnement." };
  if (!checkPassword(text(f, "password"))) {
    await new Promise((r) => setTimeout(r, 800)); // freine les essais en rafale
    return { error: "Mot de passe incorrect." };
  }
  await openSession();
  revalidatePath("/admin");
  return { ok: "Connecté." };
}

export async function logout() {
  await closeSession();
  revalidatePath("/admin");
}

export async function saveChallenge(_: ActionState, f: FormData) {
  return guard(async () => {
    const name = text(f, "name");
    if (!name) throw new Error("Donne un nom au challenge.");
    const startLocal = text(f, "start");
    const endLocal = text(f, "end");
    const startAt = startLocal ? parisLocalToUtc(startLocal) : null;
    let endAt = startAt ? (endLocal ? parisLocalToUtc(endLocal) : defaultEnd(startAt)) : null;
    if (startAt && endAt && Date.parse(endAt) <= Date.parse(startAt)) throw new Error("La fin doit être après le début.");
    if (startAt && f.get("autoEnd") === "on") endAt = defaultEnd(startAt);
    await getRepo().saveChallenge({ name, startAt, endAt, prize: text(f, "prize") || "Un skin pour le gagnant", rules: String(f.get("rules") ?? "") });
    return "Challenge enregistré.";
  });
}

export async function addPlayer(_: ActionState, f: FormData) {
  return guard(async () => {
    const riotId = text(f, "riotId");
    const m = /^(.{3,16})#([^#\s]{2,5})$/u.exec(riotId);
    if (!m) throw new Error("Riot ID attendu au format Pseudo#TAG (ex. Tom#EUW).");
    const role = text(f, "role") as Role;
    if (!ROLES.includes(role)) throw new Error("Choisis un rôle.");
    const color = /^#[0-9a-f]{6}$/i.test(text(f, "color")) ? text(f, "color") : "#3B82F6";
    const p = await registerPlayer({ riotName: m[1].trim(), riotTag: m[2], role, color });
    return `${p.riotName}#${p.riotTag} ajouté.`;
  });
}

export async function setPlayerActive(id: string, active: boolean) {
  return guard(async () => {
    await getRepo().updatePlayer(id, { active });
    return active ? "Joueur réintégré." : "Joueur retiré du classement.";
  });
}

export async function updatePlayer(_: ActionState, f: FormData) {
  return guard(async () => {
    const id = text(f, "id");
    const role = text(f, "role") as Role;
    const color = text(f, "color");
    await getRepo().updatePlayer(id, {
      ...(ROLES.includes(role) ? { role } : {}),
      ...(/^#[0-9a-f]{6}$/i.test(color) ? { color } : {}),
    });
    return "Joueur mis à jour.";
  });
}

export async function addAdjustment(_: ActionState, f: FormData) {
  return guard(async () => {
    const playerId = text(f, "playerId");
    const value = Math.trunc(Number(text(f, "value")));
    const reason = text(f, "reason");
    if (!playerId) throw new Error("Choisis un joueur.");
    if (!Number.isFinite(value) || value === 0 || Math.abs(value) > 2000) throw new Error("Valeur entre −2000 et +2000, différente de 0.");
    if (reason.length < 3) throw new Error("Le motif est obligatoire (il est affiché publiquement).");
    await getRepo().addAdjustment({ playerId, value, reason: reason.slice(0, 200), createdAt: new Date().toISOString() });
    return "Correction enregistrée.";
  });
}

export async function deleteAdjustment(id: string) {
  return guard(async () => {
    await getRepo().deleteAdjustment(id);
    return "Correction supprimée.";
  });
}

export async function syncNow(): Promise<ActionState> {
  return guard(async () => {
    const r = await runSync();
    revalidatePath("/admin");
    if (r.status === "error") throw new Error(r.message ?? "Erreur de synchro.");
    return r.status === "skipped" ? (r.message ?? "Déjà en cours.") : `Synchro ${r.status === "ok" ? "réussie" : "partielle"} (${r.requests} requêtes Riot)${r.message ? ` : ${r.message}` : ""}.`;
  });
}
