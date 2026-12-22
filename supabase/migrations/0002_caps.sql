-- Lower caps per user: 200 teams (was 500), 400 shared links (was 1,000). The plan: notes/archived/2026/12/accounts.md.

create or replace function public.cap_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- An upsert of a team already there is an update, not one more.
  if exists (select 1 from public.teams where user_id = new.user_id and id = new.id) then
    return new;
  end if;
  if (select count(*) from public.teams where user_id = new.user_id) >= 200 then
    raise exception 'team cap reached' using errcode = 'P0001', hint = 'teams_cap';
  end if;
  return new;
end $$;

create or replace function public.cap_shared_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.shared_teams where user_id = new.user_id) >= 400 then
    raise exception 'shared team cap reached' using errcode = 'P0001', hint = 'shared_teams_cap';
  end if;
  return new;
end $$;
