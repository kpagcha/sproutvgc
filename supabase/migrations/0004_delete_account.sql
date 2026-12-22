-- Deleting the account, by its owner, from the app. The user goes, and with it, by `on delete cascade`, everything of
-- theirs: teams, favorites, quiz progress, shared links, sessions. What stays is its ID, random, in `deleted_accounts`,
-- so the other devices signed in to it learn it was deleted, whenever they next ask, and sign out and wipe their copy:
-- an account's sign-in ending, or its data not being there, could be something else. The plan:
-- notes/archived/2026/12/accounts.md.

create table public.deleted_accounts (
  id         uuid primary key,
  deleted_at timestamptz not null default now()
);
-- Reached only through the functions below.
alter table public.deleted_accounts enable row level security;
revoke all on public.deleted_accounts from anon, authenticated;

-- The caller's own account, never another's: it takes no ID.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into public.deleted_accounts (id) values (me) on conflict do nothing;
  delete from auth.users where id = me;
end $$;

-- Whether an account was deleted, by its ID alone. Callable signed out: a device's sign-in may have ended by then.
create function public.account_deleted(id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.deleted_accounts d where d.id = account_deleted.id)
$$;

revoke execute on function public.delete_account(), public.account_deleted(uuid) from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;
grant execute on function public.account_deleted(uuid) to anon, authenticated;
