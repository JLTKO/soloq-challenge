import { DIVISIONS, TIERS, type Division, type Tier } from "./types";

export const TIER_SIZE = 400;
export const DIVISION_SIZE = 100;
/** Maître, GM et Challenger partagent la même base : 7 paliers × 400 */
export const MASTER_BASE = 7 * TIER_SIZE;
const APEX: Tier[] = ["MASTER", "GRANDMASTER", "CHALLENGER"];

export function isApex(tier: Tier): boolean {
  return APEX.includes(tier);
}

/** Fer IV 0 LP = 0, chaque division = 100, chaque palier = 400, Maître+ = 2800 + LP. */
export function toAbsoluteScore(tier: Tier, rank: Division | null, lp: number): number {
  if (isApex(tier)) return MASTER_BASE + Math.max(0, lp);
  const t = TIERS.indexOf(tier);
  if (t < 0) throw new Error(`Palier inconnu : ${tier}`);
  const d = DIVISIONS.indexOf(rank ?? "IV");
  if (d < 0) throw new Error(`Division inconnue : ${rank}`);
  return t * TIER_SIZE + d * DIVISION_SIZE + Math.min(Math.max(0, lp), 100);
}

/** Inverse (pour les axes de la courbe et le seed). */
export function fromAbsoluteScore(score: number): { tier: Tier; rank: Division | null; lp: number } {
  const s = Math.max(0, Math.round(score));
  if (s >= MASTER_BASE) return { tier: "MASTER", rank: null, lp: s - MASTER_BASE };
  const t = Math.floor(s / TIER_SIZE);
  const rest = s - t * TIER_SIZE;
  const d = Math.floor(rest / DIVISION_SIZE);
  return { tier: TIERS[t], rank: DIVISIONS[d], lp: rest - d * DIVISION_SIZE };
}

export const TIER_LABEL_FR: Record<Tier, string> = {
  IRON: "Fer",
  BRONZE: "Bronze",
  SILVER: "Argent",
  GOLD: "Or",
  PLATINUM: "Platine",
  EMERALD: "Émeraude",
  DIAMOND: "Diamant",
  MASTER: "Maître",
  GRANDMASTER: "Grand Maître",
  CHALLENGER: "Challenger",
};

export function rankLabel(tier: Tier | null, rank: Division | null): string {
  if (!tier) return "Non classé";
  return isApex(tier) ? TIER_LABEL_FR[tier] : `${TIER_LABEL_FR[tier]} ${rank ?? ""}`.trim();
}

/** Libellé court pour un score absolu, ex. « Or II · 45 LP ». */
export function scoreLabel(score: number): string {
  const { tier, rank, lp } = fromAbsoluteScore(score);
  return `${rankLabel(tier, rank)} · ${lp} LP`;
}
