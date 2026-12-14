-- SoloQ Challenge : schéma initial
-- Toutes les écritures passent par le serveur Next.js avec la clé service_role.
-- RLS est activé partout ; le public ne lit que les vues v_* (sans PUUID ni données brutes).

create table if not exists challenge (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'SoloQ Challenge',
  start_at timestamptz,            -- null tant que la date n'est pas annoncée
  end_at timestamptz,              -- par défaut début + 5 jours
  prize text not null default 'Un skin pour le gagnant',
  rules text not null default '',
  updated_at timestamptz not null default now()
);
insert into challenge (id) values (1) on conflict do nothing;

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  riot_name text not null,
  riot_tag text not null,
  puuid text unique,
  role text not null default 'MID' check (role in ('TOP','JUNGLE','MID','ADC','SUPPORT')),
  color text not null default '#3B82F6',
  active boolean not null default true,
  profile_icon_id integer,
  created_at timestamptz not null default now()
);

create table if not exists rank_snapshots (
  id bigint generated always as identity primary key,
  player_id uuid not null references players(id) on delete cascade,
  taken_at timestamptz not null default now(),
  tier text,                       -- null = non classé / en placement
  rank text,
  lp integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  score integer,                   -- score absolu, null si non classé
  hot_streak boolean not null default false
);
create index if not exists rank_snapshots_player_time on rank_snapshots (player_id, taken_at);

create table if not exists matches (
  match_id text primary key,
  started_at timestamptz not null,
  duration_s integer not null,
  queue integer not null,
  remake boolean not null default false,
  participants jsonb not null default '[]',  -- les 10 joueurs, version compacte
  raw jsonb,                                 -- réponse match-v5 complète (cache, ne change jamais)
  fetched_at timestamptz not null default now()
);
create index if not exists matches_started on matches (started_at desc);

create table if not exists player_matches (
  player_id uuid not null references players(id) on delete cascade,
  match_id text not null references matches(match_id) on delete cascade,
  champion text not null,
  champion_id integer not null,
  role text not null default '',
  kills integer not null,
  deaths integer not null,
  assists integer not null,
  cs integer not null,
  win boolean not null,
  lp_delta integer,
  lp_approx boolean not null default false,
  lp_status text not null default 'pending' check (lp_status in ('pending','done','placement')),
  primary key (player_id, match_id)
);
create index if not exists player_matches_match on player_matches (match_id);

create table if not exists adjustments (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  value integer not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists live_games (
  player_id uuid primary key references players(id) on delete cascade,
  game_id text not null,
  champion_id integer not null,
  champion text,
  started_at timestamptz,
  checked_at timestamptz not null default now()
);

create table if not exists sync_log (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'running' check (status in ('ok','error','partial','skipped','running')),
  requests integer not null default 0,
  message text
);
create index if not exists sync_log_started on sync_log (started_at desc);

-- RLS : aucune politique sur les tables = aucun accès pour anon / authenticated.
alter table challenge enable row level security;
alter table players enable row level security;
alter table rank_snapshots enable row level security;
alter table matches enable row level security;
alter table player_matches enable row level security;
alter table adjustments enable row level security;
alter table live_games enable row level security;
alter table sync_log enable row level security;

-- Vues publiques en lecture (le site lui-même lit côté serveur, ces vues servent si
-- vous voulez brancher autre chose dessus avec la clé anon).
create or replace view v_players as
  select id, slug, riot_name, riot_tag, role, color, active, profile_icon_id from players where active;
create or replace view v_rank_snapshots as
  select player_id, taken_at, tier, rank, lp, wins, losses, score from rank_snapshots;
create or replace view v_games as
  select pm.player_id, pm.match_id, m.started_at, m.duration_s, m.queue, m.remake, pm.champion, pm.role,
         pm.kills, pm.deaths, pm.assists, pm.cs, pm.win, pm.lp_delta, pm.lp_approx
  from player_matches pm join matches m using (match_id);
create or replace view v_adjustments as
  select player_id, value, reason, created_at from adjustments;

revoke all on all tables in schema public from anon, authenticated;
grant select on v_players, v_rank_snapshots, v_games, v_adjustments to anon, authenticated;
