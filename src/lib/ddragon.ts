import "server-only";

/** Data Dragon : version courante des icônes (mise en cache 24 h), avec repli si le réseau échoue. */
const FALLBACK_VERSION = "15.24.1";
const DD = "https://ddragon.leagueoflegends.com";

export async function getDdragonVersion(): Promise<string> {
  try {
    const res = await fetch(`${DD}/api/versions.json`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return FALLBACK_VERSION;
    const versions = (await res.json()) as string[];
    return versions[0] ?? FALLBACK_VERSION;
  } catch {
    return FALLBACK_VERSION;
  }
}

/** championId (nombre) → identifiant Data Dragon (ex. 62 → "MonkeyKing"), pour spectator-v5. */
export async function getChampionNames(version: string): Promise<Record<number, string>> {
  try {
    const res = await fetch(`${DD}/cdn/${version}/data/fr_FR/champion.json`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return {};
    const json = (await res.json()) as { data: Record<string, { key: string; id: string }> };
    return Object.fromEntries(Object.values(json.data).map((c) => [Number(c.key), c.id]));
  } catch {
    return {};
  }
}
