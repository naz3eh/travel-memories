-- PREPARED ONLY: requires explicit approval before installation.
-- Installing creates no requests and deletes no users or files.
begin;

create table public.account_deletion_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;

-- NULL is a read-only capability/pending-state probe. No target ID is accepted.
create function public.prepare_my_account_deletion(p_confirmation text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := auth.uid();
begin
  if v_owner is null or auth.role() is distinct from 'authenticated' then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_confirmation is null then
    return exists (select 1 from public.account_deletion_requests where user_id = v_owner);
  end if;
  if p_confirmation is distinct from 'DELETE' then
    raise exception 'Explicit DELETE confirmation required' using errcode = '22023';
  end if;
  -- Storage upload guards take KEY SHARE on this same owner row. Wait for
  -- earlier uploads, then block new ones before beginning Storage API cleanup.
  perform 1 from auth.users where id = v_owner for update;
  if not found then raise exception 'Account unavailable' using errcode = '28000'; end if;
  insert into public.account_deletion_requests(user_id) values (v_owner) on conflict do nothing;
  update public.profiles set visibility = 'private', leaderboard_opt_in = false where id = v_owner;
  return true;
end;
$$;

create function public.guard_account_deletion_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := auth.uid();
begin
  if auth.role() = 'authenticated' and new.bucket_id in ('stamps-redacted', 'memories-photos', 'share-cards') then
    perform 1 from auth.users where id = v_owner for key share;
    if not found or exists (select 1 from public.account_deletion_requests where user_id = v_owner) then
      raise exception 'Account deletion is in progress; uploads are paused' using errcode = '55000';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_account_deletion_upload before insert or update on storage.objects
for each row execute function public.guard_account_deletion_upload();

create function public.keep_deleting_passport_private()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.account_deletion_requests where user_id = new.id) then
    new.visibility := 'private';
    new.leaderboard_opt_in := false;
  end if;
  return new;
end;
$$;
create trigger keep_deleting_passport_private before insert or update on public.profiles
for each row execute function public.keep_deleting_passport_private();

create function public.delete_my_account(p_confirmation text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := auth.uid();
begin
  if v_owner is null or auth.role() is distinct from 'authenticated' then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_confirmation is distinct from 'DELETE' then
    raise exception 'Explicit DELETE confirmation required' using errcode = '22023';
  end if;
  perform 1 from auth.users where id = v_owner for update;
  if not found then raise exception 'Account unavailable' using errcode = '28000'; end if;
  if not exists (select 1 from public.account_deletion_requests where user_id = v_owner) then
    raise exception 'Prepare account deletion first' using errcode = '55000';
  end if;
  -- Never DELETE storage.objects in SQL: that would orphan the actual files.
  -- The authenticated server route must remove them via the Storage API first.
  if exists (
    select 1 from storage.objects where owner_id = v_owner::text or owner = v_owner
      or (bucket_id in ('stamps-redacted', 'memories-photos', 'share-cards')
        and (storage.foldername(name))[1] = v_owner::text)
  ) then
    raise exception 'Owned Storage files remain; retry cleanup before deleting the account' using errcode = '55000';
  end if;
  -- Existing foreign keys cascade to profiles, stamps, memories, flights,
  -- follows, refresh tokens/sessions and this account's deletion request.
  delete from auth.users where id = v_owner;
end;
$$;

revoke all on function public.prepare_my_account_deletion(text) from public, anon, authenticated;
revoke all on function public.delete_my_account(text) from public, anon, authenticated;
revoke all on function public.guard_account_deletion_upload() from public, anon, authenticated;
revoke all on function public.keep_deleting_passport_private() from public, anon, authenticated;
grant execute on function public.prepare_my_account_deletion(text) to authenticated;
grant execute on function public.delete_my_account(text) to authenticated;

commit;
