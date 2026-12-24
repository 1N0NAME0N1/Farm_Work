create or replace function public.has_integer_targets_at_most(p_targets jsonb, p_types text[], p_max integer)
returns boolean
language sql
immutable
parallel safe
as $$
  select coalesce(bool_and(
    case when jsonb_typeof(p_targets -> selected.type) = 'number' then
      (p_targets ->> selected.type)::numeric <= p_max
      and trunc((p_targets ->> selected.type)::numeric) = (p_targets ->> selected.type)::numeric
    else false end
  ), false)
  from unnest(p_types) as selected(type);
$$;

alter table public.farm_jobs
  add column if not exists shrine_types text[] not null default '{}'::text[],
  add column if not exists shrine_targets jsonb not null default '{}'::jsonb,
  add column if not exists material_types text[] not null default '{}'::text[],
  add column if not exists material_targets jsonb not null default '{}'::jsonb,
  add column if not exists monster_types text[] not null default '{}'::text[],
  add column if not exists monster_targets jsonb not null default '{}'::jsonb;

alter table public.farm_jobs
  drop constraint if exists farm_jobs_service_check,
  drop constraint if exists farm_jobs_services_check,
  drop constraint if exists farm_jobs_shrine_targets_check,
  drop constraint if exists farm_jobs_shrine_target_object_check,
  drop constraint if exists farm_jobs_material_targets_check,
  drop constraint if exists farm_jobs_monster_targets_check,
  add constraint farm_jobs_service_check check (service in ('gem_farm', 'ore_farm', 'oculus_farm', 'shrine_upgrade', 'material_farm', 'monster_farm', 'world_quest', 'story_quest', 'account_care')),
  add constraint farm_jobs_services_check check (
    cardinality(services) > 0
    and services <@ array['gem_farm', 'ore_farm', 'oculus_farm', 'shrine_upgrade', 'material_farm', 'monster_farm', 'world_quest', 'story_quest', 'account_care']::text[]
    and service = any(services)
    and (game = 'genshin' or services <@ array['gem_farm', 'account_care']::text[])
  ),
  add constraint farm_jobs_shrine_target_object_check check (jsonb_typeof(shrine_targets) = 'object'),
  add constraint farm_jobs_shrine_targets_check check (
    (services @> array['shrine_upgrade']::text[] and game = 'genshin' and cardinality(shrine_types) > 0 and shrine_targets ?& shrine_types and shrine_targets - shrine_types = '{}'::jsonb and public.has_positive_integer_targets(shrine_targets, shrine_types) and public.has_integer_targets_at_most(shrine_targets, shrine_types, 50))
    or (not services @> array['shrine_upgrade']::text[] and cardinality(shrine_types) = 0 and shrine_targets = '{}'::jsonb)
  ),
  add constraint farm_jobs_material_targets_check check ((services @> array['material_farm']::text[] and game = 'genshin' and cardinality(material_types) > 0 and material_targets ?& material_types and material_targets - material_types = '{}'::jsonb and public.has_positive_integer_targets(material_targets, material_types)) or (not services @> array['material_farm']::text[] and cardinality(material_types) = 0 and material_targets = '{}'::jsonb)),
  add constraint farm_jobs_monster_targets_check check ((services @> array['monster_farm']::text[] and game = 'genshin' and cardinality(monster_types) > 0 and monster_targets ?& monster_types and monster_targets - monster_types = '{}'::jsonb and public.has_positive_integer_targets(monster_targets, monster_types)) or (not services @> array['monster_farm']::text[] and cardinality(monster_types) = 0 and monster_targets = '{}'::jsonb));

notify pgrst, 'reload schema';
