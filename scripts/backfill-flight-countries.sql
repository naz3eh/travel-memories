-- Read-only dump for scripts/backfill-flight-countries.ts: every profile with flights,
-- its legs, visited countries and stamped countries, in the app's row shape.
select p.id, p.username, p.home_country_code,
  (select jsonb_agg(to_jsonb(l) - 'profile_id') from public.journey_legs l where l.profile_id = p.id) as legs,
  coalesce((select jsonb_agg(jsonb_build_object('country_code', v.country_code, 'status', v.status, 'is_hidden', v.is_hidden))
    from public.visited_countries v where v.profile_id = p.id), '[]'::jsonb) as visited,
  coalesce((select jsonb_agg(distinct s.country_code) from public.stamps s where s.profile_id = p.id), '[]'::jsonb) as stamp_countries
from public.profiles p
where exists (select 1 from public.journey_legs l where l.profile_id = p.id and l.mode = 'flight')
order by p.username;
