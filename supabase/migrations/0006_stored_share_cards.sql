-- Public, immutable, deliberately shared snapshots; never original travel photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('share-cards', 'share-cards', true, 8388608, array['image/png', 'application/json'])
on conflict (id) do nothing;

create policy "Owners read share card objects" on storage.objects for select to authenticated
using (bucket_id = 'share-cards' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Owners create immutable share cards" on storage.objects for insert to authenticated
with check (
  bucket_id = 'share-cards'
  and name ~ ('^' || auth.uid()::text || '/[0-9a-f]{64}/((day|night)-(og|square|story)[.]png|snapshot[.]json)$')
);
create policy "Owners remove share cards" on storage.objects for delete to authenticated
using (bucket_id = 'share-cards' and (storage.foldername(name))[1] = auth.uid()::text);

alter table public.profiles
  add column share_card_revision text check (share_card_revision ~ '^[0-9a-f]{64}$'),
  add column share_card_data_version uuid not null default gen_random_uuid();

-- Optimistic publication guard: a render started before another tab's edit
-- cannot replace the new profile's OG pointer with an old score or home country.
create function public.invalidate_profile_share_card()
returns trigger language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - array['share_card_revision', 'share_card_data_version', 'updated_at'])
     is distinct from
     (to_jsonb(old) - array['share_card_revision', 'share_card_data_version', 'updated_at']) then
    new.share_card_data_version := gen_random_uuid();
    new.share_card_revision := null;
  end if;
  return new;
end;
$$;
create trigger invalidate_profile_share_card before update on public.profiles
for each row execute function public.invalidate_profile_share_card();

create function public.invalidate_travel_share_card()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
  set share_card_revision = null, share_card_data_version = gen_random_uuid()
  where id = case when TG_OP = 'DELETE' then old.profile_id else new.profile_id end;
  return null;
end;
$$;
create trigger invalidate_country_share_card after insert or update or delete on public.visited_countries
for each row execute function public.invalidate_travel_share_card();
create trigger invalidate_stamp_share_card after insert or update or delete on public.stamps
for each row execute function public.invalidate_travel_share_card();
create trigger invalidate_memory_share_card after insert or update or delete on public.memories
for each row execute function public.invalidate_travel_share_card();
create trigger invalidate_leg_share_card after insert or update or delete on public.journey_legs
for each row execute function public.invalidate_travel_share_card();
create trigger invalidate_border_share_card after insert or update or delete on public.land_borders
for each row execute function public.invalidate_travel_share_card();
