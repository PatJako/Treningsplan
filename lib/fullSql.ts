// Fullstendig SQL-oppsettsskript (vises som kopierbar kodeblokk på Innstillinger).
export const FULL_SETUP_SQL = `-- ============================================================
-- Treningsplan-app: fullstendig databaseskjema
-- Kjør denne i Supabase → SQL Editor.
-- RLS er aktivert på alle tabeller; brukere ser kun egne rader
-- (auth.uid() = user_id). Bruk KUN anon/publishable-nøkkelen i
-- appen – aldri service_role.
-- ============================================================

create extension if not exists "pgcrypto";

-- ── plans ──────────────────────────────────────────────────────
create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  created_at timestamptz default now()
);

-- ── sessions ───────────────────────────────────────────────────
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  sport text not null default 'annet',
  title text,
  description text,
  planned_km numeric default 0,
  planned_min integer default 0,
  zone_low_min integer default 0,
  zone_medium_min integer default 0,
  zone_high_min integer default 0,
  start_time text default '08:00',
  sort_order integer default 0
);

create index if not exists sessions_user_date_idx on sessions (user_id, date);

-- ── activities ─────────────────────────────────────────────────
create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  external_id text,
  started_at timestamptz,
  date date,
  sport text,
  duration_min integer,
  distance_km numeric,
  avg_hr integer,
  max_hr integer,
  calories integer,
  source text default 'manuell',
  unique (user_id, external_id)
);

-- ── strava_tokens ──────────────────────────────────────────────
create table if not exists strava_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_token text not null,
  refresh_token text not null,
  expires_at bigint,
  last_sync_at timestamptz
);

-- ── RLS ────────────────────────────────────────────────────────
alter table plans enable row level security;
alter table sessions enable row level security;
alter table activities enable row level security;
alter table strava_tokens enable row level security;

create policy "own plans" on plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own sessions" on sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own activities" on activities
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own strava tokens" on strava_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
`;
