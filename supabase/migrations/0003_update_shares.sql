-- Shared links updated in place: sharing a team again updates its link to the team as it is now, unless the user
-- keeps a link for each version. Their owner may change what a link shares (`data`, its `hash`), never its slug nor
-- whose it is. The plan: notes/archived/2026/12/accounts.md.

alter table public.shared_teams add column updated_at timestamptz; -- null until first updated

grant update (data, hash) on public.shared_teams to authenticated;
create policy own_update on public.shared_teams for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- `updated_at` set by the database, as `user_state`'s.
create trigger touch_updated_at before update on public.shared_teams for each row
  execute function public.touch_updated_at();
