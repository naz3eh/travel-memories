-- Historical default-true flags do not prove an explicit ranking choice.
-- Add a confirmation version without rewriting any existing profile rows.
alter table public.profiles alter column leaderboard_opt_in set default false;
alter table public.profiles add column leaderboard_consent_version integer;

create or replace function public.list_leaderboard_passports(page_offset integer default 0)
returns setof jsonb language sql stable security invoker set search_path = '' as $$
  select public.get_passport_by_username(p.username)
  from public.profiles p
  where p.visibility = 'public' and p.leaderboard_opt_in and p.leaderboard_consent_version = 1
  order by p.username
  limit 250 offset greatest(page_offset, 0);
$$;
