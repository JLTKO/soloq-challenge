const DD = "https://ddragon.leagueoflegends.com";
export const championIcon = (version: string, champion: string) => `${DD}/cdn/${version}/img/champion/${champion}.png`;
export const profileIcon = (version: string, id: number) => `${DD}/cdn/${version}/img/profileicon/${id}.png`;
export const rankEmblem = (tier: string) =>
  `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${tier.toLowerCase()}.svg`;
export const opggUrl = (name: string, tag: string) => `https://op.gg/fr/lol/summoners/euw/${encodeURIComponent(`${name}-${tag}`)}`;
export const leagueOfGraphsUrl = (name: string, tag: string) =>
  `https://www.leagueofgraphs.com/fr/summoner/euw/${encodeURIComponent(`${name}-${tag}`)}`;
export const riotId = (p: { riotName: string; riotTag: string }) => `${p.riotName}#${p.riotTag}`;
