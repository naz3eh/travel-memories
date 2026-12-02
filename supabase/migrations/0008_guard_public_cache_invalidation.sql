-- Only actual owner changes may invalidate global public caches, once per revision.
create table public.public_cache_revisions (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  data_version uuid not null,
  card_revision text
);
alter table public.public_cache_revisions enable row level security;
revoke all on public.public_cache_revisions from public, anon, authenticated;

create function public.claim_public_cache_revalidation()
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.public_cache_revisions (profile_id, data_version, card_revision)
  select p.id, p.share_card_data_version, p.share_card_revision
  from public.profiles p where p.id = (select auth.uid())
  on conflict (profile_id) do update
  set data_version = excluded.data_version, card_revision = excluded.card_revision
  where public.public_cache_revisions.data_version is distinct from excluded.data_version
     or public.public_cache_revisions.card_revision is distinct from excluded.card_revision;
  return found;
end;
$$;
revoke execute on function public.claim_public_cache_revalidation() from public, anon;
grant execute on function public.claim_public_cache_revalidation() to authenticated;
