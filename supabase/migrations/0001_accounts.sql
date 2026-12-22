-- Accounts: favorites and quiz progress, teams, shared teams. The plan: notes/archived/2026/12/accounts.md.
-- Run once, in the SQL editor of the Supabase project (or `npx supabase db push`).

-- ---- Tables ----

-- Favorites and quiz progress: one JSON document per user and key.
create table public.user_state (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null check (key in ('favorites', 'quiz.types', 'quiz.speed')),
  data       jsonb not null check (octet_length(data::text) < 1024 * 1024),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Teams: one row per team, under the id the builder already gives it.
create table public.teams (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id      text not null check (length(id) between 1 and 64),
  data    jsonb not null check (octet_length(data::text) < 16 * 1024), -- the Team, notes included
  updated bigint not null,                -- the team's own `updated` (ms), what merges compare
  deleted boolean not null default false, -- kept a while so a stale device doesn't bring it back
  primary key (user_id, id)
);

-- Shared teams: a frozen copy each, made when shared. Its team can change or go; the link stays as it was.
create table public.shared_teams (
  slug       text primary key check (slug ~ '^[A-Za-z0-9]{8}$'),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  team_id    text not null check (length(team_id) between 1 and 64), -- which of the owner's teams it was copied from
  data       jsonb not null check (octet_length(data::text) < 16 * 1024), -- the Team, notes only if chosen
  hash       text not null check (length(hash) <= 128), -- of `data`: an unchanged team gets back the same link
  created_at timestamptz not null default now(),
  unique (user_id, hash)
);
create index shared_teams_user on public.shared_teams (user_id);

-- ---- Row-level security: each user reaches their own rows alone ----

alter table public.user_state enable row level security;
alter table public.teams enable row level security;
alter table public.shared_teams enable row level security;

create policy own on public.user_state for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.teams for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Shared teams are made and removed by their owner, never edited (frozen).
create policy own_read on public.shared_teams for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.shared_teams for insert to authenticated with check (user_id = (select auth.uid()));
create policy own_delete on public.shared_teams for delete to authenticated using (user_id = (select auth.uid()));

-- Signed out, no table at all: shared teams are read through `shared_team` below.
revoke all on public.user_state, public.teams, public.shared_teams from anon;
revoke update on public.shared_teams from authenticated;

-- ---- Caps per user (see Caps in the plan) ----

create function public.cap_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- An upsert of a team already there is an update, not one more.
  if exists (select 1 from public.teams where user_id = new.user_id and id = new.id) then
    return new;
  end if;
  if (select count(*) from public.teams where user_id = new.user_id) >= 500 then
    raise exception 'team cap reached' using errcode = 'P0001', hint = 'teams_cap';
  end if;
  return new;
end $$;
create trigger cap_teams before insert on public.teams for each row execute function public.cap_teams();

create function public.cap_shared_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.shared_teams where user_id = new.user_id) >= 1000 then
    raise exception 'shared team cap reached' using errcode = 'P0001', hint = 'shared_teams_cap';
  end if;
  return new;
end $$;
create trigger cap_shared_teams before insert on public.shared_teams for each row
  execute function public.cap_shared_teams();

-- `updated_at` set by the database, not the client.
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger touch_updated_at before update on public.user_state for each row
  execute function public.touch_updated_at();

-- ---- Functions callable by anyone ----

-- A shared team, by its slug alone. A function rather than a policy: a policy letting anyone read the rows would let
-- anyone list them all.
create function public.shared_team(slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.data from public.shared_teams s where s.slug = shared_team.slug
$$;

-- The keep-alive the scheduled workflow calls, so a quiet week doesn't pause the free project.
create function public.ping() returns int
language sql stable as $$ select 1 $$;

-- Functions are callable by everyone by default: only these two, and only these.
revoke execute on function public.cap_teams(), public.cap_shared_teams(), public.touch_updated_at()
  from public, anon, authenticated;
revoke execute on function public.shared_team(text), public.ping() from public;
grant execute on function public.shared_team(text), public.ping() to anon, authenticated;
