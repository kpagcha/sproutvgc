-- What signed-in users may do with each table, said outright. The migrations before relied on Supabase granting it by
-- default to new tables, which the local stack does and the hosted project doesn't: nothing synced there (403). Row-level
-- security still keeps each user to their own rows. A new table needs its grants in its migration. The plan:
-- notes/archived/2026/12/accounts.md.

revoke all on public.user_state, public.teams, public.shared_teams from anon, authenticated;

grant select, insert, update, delete on public.user_state, public.teams to authenticated;
-- Of a shared team, only what it shares can change (`0003_update_shares.sql`).
grant select, insert, delete on public.shared_teams to authenticated;
grant update (data, hash) on public.shared_teams to authenticated;
