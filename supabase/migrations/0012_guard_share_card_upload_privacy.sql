-- Install only after shared-project compatibility approval. Private passports
-- must not regain public origin files from uploads that outlive withdrawal.
create or replace function public.guard_current_share_card_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_request_owner uuid := auth.uid();
  v_owner_text text;
  v_owner uuid;
  v_visibility text;
  v_data_version uuid;
begin
  if new.bucket_id <> 'share-cards' then return new; end if;
  -- Storage authorizes the request with RLS, then performs its final object
  -- INSERT through its privileged backend connection. JWT claims can be empty
  -- there; owner_id (legacy owner) is assigned by Storage from that request.
  -- https://supabase.com/docs/guides/storage/security/ownership
  v_owner_text := coalesce(nullif(new.owner_id, ''), new.owner::text, v_request_owner::text);
  if v_owner_text is null or v_owner_text !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    raise exception 'An authenticated object owner is required.' using errcode = '42501';
  end if;
  v_owner := v_owner_text::uuid;
  if (v_request_owner is not null and v_request_owner <> v_owner)
    or (new.owner is not null and new.owner <> v_owner)
    or split_part(new.name, '/', 1) is distinct from v_owner::text then
    raise exception 'Card uploads must stay within the authenticated owner prefix.' using errcode = '42501';
  end if;

  -- SHARE conflicts with profile updates, unlike KEY SHARE. Thus a privacy
  -- update waits for earlier object inserts before purging, while inserts
  -- arriving after it must observe the new visibility and data version.
  select p.visibility, p.share_card_data_version
    into v_visibility, v_data_version
    from public.profiles p where p.id = v_owner
    for share;
  if not found or v_visibility not in ('public', 'unlisted') then
    raise exception 'Private passports cannot publish card files.' using errcode = '42501';
  end if;
  -- New clients supply this version on every PNG/manifest. Legacy production
  -- clients do not: preserve their public uploads until a compatible rollout.
  -- Their pre-existing stale-public-image race is NOT fixed by this exemption;
  -- the private-visibility lock above remains mandatory for every client.
  if new.user_metadata ? 'passportDataVersion'
    and new.user_metadata->>'passportDataVersion' is distinct from v_data_version::text then
    raise exception 'Passport changed or is private; prepare the current card.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_current_share_card_upload() from public, anon, authenticated;
drop trigger if exists guard_current_share_card_upload on storage.objects;
create trigger guard_current_share_card_upload before insert on storage.objects
for each row execute function public.guard_current_share_card_upload();
