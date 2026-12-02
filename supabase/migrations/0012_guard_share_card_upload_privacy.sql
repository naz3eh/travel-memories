-- Isolated preview only for this release. A late render must not recreate
-- withdrawn public files after a privacy change or any newer passport edit.
create function public.guard_current_share_card_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_visibility text;
  v_data_version uuid;
begin
  if new.bucket_id <> 'share-cards' then return new; end if;
  if v_owner is null then
    raise exception 'Authentication required for card uploads.' using errcode = '42501';
  end if;

  -- SHARE conflicts with profile updates, unlike KEY SHARE. Thus a privacy
  -- update waits for earlier object inserts before purging, while inserts
  -- arriving after it must observe the new visibility and data version.
  select p.visibility, p.share_card_data_version
    into v_visibility, v_data_version
    from public.profiles p where p.id = v_owner
    for share;
  if not found or v_visibility not in ('public', 'unlisted')
    or new.user_metadata->>'passportDataVersion' is distinct from v_data_version::text then
    raise exception 'Passport changed or is private; prepare the current card.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_current_share_card_upload() from public, anon, authenticated;
create trigger guard_current_share_card_upload before insert on storage.objects
for each row execute function public.guard_current_share_card_upload();
