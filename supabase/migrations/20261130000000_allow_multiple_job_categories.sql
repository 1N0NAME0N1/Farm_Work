alter table public.farm_jobs
  add column if not exists services text[];

update public.farm_jobs
set services = array[service]::text[]
where services is null;

alter table public.farm_jobs
  alter column services set default array['gem_farm']::text[],
  alter column services set not null;

alter table public.farm_jobs
  drop constraint if exists farm_jobs_quest_check,
  drop constraint if exists farm_jobs_ore_target_keys_check,
  drop constraint if exists farm_jobs_ore_farm_check,
  drop constraint if exists farm_jobs_oculus_target_values_check,
  drop constraint if exists farm_jobs_oculus_farm_check,
  add constraint farm_jobs_services_check check (
    cardinality(services) > 0
    and services <@ array['gem_farm', 'ore_farm', 'oculus_farm', 'world_quest', 'story_quest', 'account_care']::text[]
    and service = any(services)
    and (game = 'genshin' or services <@ array['gem_farm', 'account_care']::text[])
  ),
  add constraint farm_jobs_gem_service_check check ((services @> array['gem_farm']::text[] and target_gems > 0) or (not services @> array['gem_farm']::text[] and target_gems = 0)),
  add constraint farm_jobs_quest_check check (((services && array['world_quest', 'story_quest']::text[]) and game = 'genshin' and target_quests > 0) or (not services && array['world_quest', 'story_quest']::text[] and target_quests = 0)),
  add constraint farm_jobs_ore_target_keys_check check ((services @> array['ore_farm']::text[] and (ore_targets ?& ore_types and ore_targets - ore_types = '{}'::jsonb and public.has_positive_integer_targets(ore_targets, ore_types))) or (not services @> array['ore_farm']::text[] and ore_targets = '{}'::jsonb)),
  add constraint farm_jobs_ore_farm_check check ((services @> array['ore_farm']::text[] and game = 'genshin' and cardinality(ore_types) > 0) or (not services @> array['ore_farm']::text[] and cardinality(ore_types) = 0)),
  add constraint farm_jobs_oculus_target_values_check check ((services @> array['oculus_farm']::text[] and oculus_targets ?& oculus_types and oculus_targets - oculus_types = '{}'::jsonb and public.has_positive_integer_targets(oculus_targets, oculus_types)) or (not services @> array['oculus_farm']::text[] and oculus_targets = '{}'::jsonb)),
  add constraint farm_jobs_oculus_farm_check check ((services @> array['oculus_farm']::text[] and game = 'genshin' and cardinality(oculus_types) > 0) or (not services @> array['oculus_farm']::text[] and cardinality(oculus_types) = 0)),
  add constraint farm_jobs_account_duration_check check ((services @> array['account_care']::text[] and duration_days > 0) or (not services @> array['account_care']::text[] and duration_days = 0));

notify pgrst, 'reload schema';

