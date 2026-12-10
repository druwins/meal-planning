-- CookOnce — Shared Weekly Meal Planner Schema (Supabase / PostgreSQL)
-- Isolated inside the dedicated `meal_planning` schema so this app can safely
-- share a Supabase project with other apps without table/function collisions.
--
-- Setup:
-- 1. Run this entire script in the Supabase SQL Editor (Database -> SQL Editor -> New query).
-- 2. In Supabase Dashboard -> Project Settings -> Data API (API) -> Exposed schemas,
--    add `meal_planning` and save.

create extension if not exists pgcrypto;

create schema if not exists meal_planning;

-- 1. Households
create table if not exists meal_planning.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Kitchen',
  invite_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Household members
create table if not exists meal_planning.household_members (
  household_id uuid not null references meal_planning.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- 3. Meal entries (Lunch & Dinner only; 1 cooked meal/day + linked leftovers)
create table if not exists meal_planning.meal_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references meal_planning.households(id) on delete cascade,
  meal_date date not null,
  slot text not null check (slot in ('lunch', 'dinner')),
  mode text not null check (mode in ('cook', 'leftovers', 'out')),
  title text not null default '',
  source_entry_id uuid references meal_planning.meal_entries(id) on delete set null,
  assigned_to text,
  notes text,
  recipe_url text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, meal_date, slot),
  check (source_entry_id is null or source_entry_id <> id)
);

create index if not exists meal_entries_household_date_idx
  on meal_planning.meal_entries (household_id, meal_date);

create index if not exists meal_entries_source_idx
  on meal_planning.meal_entries (source_entry_id);

-- Auto-update updated_at timestamp
create or replace function meal_planning.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists meal_entries_set_updated_at on meal_planning.meal_entries;
create trigger meal_entries_set_updated_at
  before update on meal_planning.meal_entries
  for each row execute function meal_planning.set_updated_at();

-- Helper: check if current authenticated user belongs to a household (avoids RLS recursion)
create or replace function meal_planning.is_household_member(p_household_id uuid)
returns boolean
language sql
security definer
stable
set search_path = meal_planning, public
as $$
  select exists (
    select 1
    from meal_planning.household_members
    where household_id = p_household_id
      and user_id = auth.uid()
  );
$$;

-- Helper: generate readable 6-char invite code (no 0/O/1/I ambiguity)
create or replace function meal_planning.generate_invite_code()
returns text
language plpgsql
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from meal_planning.households where invite_code = code);
  end loop;
  return code;
end;
$$;

-- RPC: Create a new shared household and add the creator as owner
create or replace function meal_planning.create_household(
  p_name text default 'Our Kitchen',
  p_display_name text default 'Partner'
)
returns meal_planning.households
language plpgsql
security definer
set search_path = meal_planning, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household meal_planning.households;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into meal_planning.households (name, invite_code, created_by)
  values (
    coalesce(nullif(trim(p_name), ''), 'Our Kitchen'),
    meal_planning.generate_invite_code(),
    v_user_id
  )
  returning * into v_household;

  insert into meal_planning.household_members (household_id, user_id, display_name, role)
  values (
    v_household.id,
    v_user_id,
    coalesce(nullif(trim(p_display_name), ''), 'Partner'),
    'owner'
  );

  return v_household;
end;
$$;

-- RPC: Join an existing household using its invite code
create or replace function meal_planning.join_household_by_code(
  p_invite_code text,
  p_display_name text default 'Partner'
)
returns meal_planning.households
language plpgsql
security definer
set search_path = meal_planning, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household meal_planning.households;
  v_clean_code text := upper(regexp_replace(coalesce(p_invite_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_household
  from meal_planning.households
  where invite_code = v_clean_code;

  if v_household.id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into meal_planning.household_members (household_id, user_id, display_name, role)
  values (
    v_household.id,
    v_user_id,
    coalesce(nullif(trim(p_display_name), ''), 'Partner'),
    'member'
  )
  on conflict (household_id, user_id) do update
    set display_name = excluded.display_name;

  return v_household;
end;
$$;

-- RPC: Atomically swap lunch and dinner on a single date while preserving entry IDs & leftover links
create or replace function meal_planning.swap_day_slots(
  p_household_id uuid,
  p_meal_date date
)
returns void
language plpgsql
security definer
set search_path = meal_planning, public
as $$
declare
  v_lunch_id uuid;
  v_dinner_id uuid;
begin
  if not meal_planning.is_household_member(p_household_id) then
    raise exception 'Not a member of this household';
  end if;

  select id into v_lunch_id
  from meal_planning.meal_entries
  where household_id = p_household_id and meal_date = p_meal_date and slot = 'lunch';

  select id into v_dinner_id
  from meal_planning.meal_entries
  where household_id = p_household_id and meal_date = p_meal_date and slot = 'dinner';

  if v_lunch_id is null and v_dinner_id is null then
    return;
  end if;

  if v_lunch_id is not null and v_dinner_id is not null then
    -- Park lunch on a sentinel date inside this transaction to satisfy the unique index
    update meal_planning.meal_entries
      set meal_date = date '1900-01-01', updated_by = auth.uid()
      where id = v_lunch_id;

    update meal_planning.meal_entries
      set slot = 'lunch', updated_by = auth.uid()
      where id = v_dinner_id;

    update meal_planning.meal_entries
      set meal_date = p_meal_date, slot = 'dinner', updated_by = auth.uid()
      where id = v_lunch_id;
  elsif v_lunch_id is not null then
    update meal_planning.meal_entries
      set slot = 'dinner', updated_by = auth.uid()
      where id = v_lunch_id;
  else
    update meal_planning.meal_entries
      set slot = 'lunch', updated_by = auth.uid()
      where id = v_dinner_id;
  end if;
end;
$$;

-- Enable Row Level Security
alter table meal_planning.households enable row level security;
alter table meal_planning.household_members enable row level security;
alter table meal_planning.meal_entries enable row level security;

-- Households policies
drop policy if exists "Members can view their household" on meal_planning.households;
create policy "Members can view their household"
  on meal_planning.households for select
  using (meal_planning.is_household_member(id));

drop policy if exists "Members can update their household" on meal_planning.households;
create policy "Members can update their household"
  on meal_planning.households for update
  using (meal_planning.is_household_member(id));

-- Household members policies
drop policy if exists "Members can view household roster" on meal_planning.household_members;
create policy "Members can view household roster"
  on meal_planning.household_members for select
  using (meal_planning.is_household_member(household_id));

drop policy if exists "Members can update own profile" on meal_planning.household_members;
create policy "Members can update own profile"
  on meal_planning.household_members for update
  using (user_id = auth.uid());

drop policy if exists "Members can leave household" on meal_planning.household_members;
create policy "Members can leave household"
  on meal_planning.household_members for delete
  using (user_id = auth.uid());

-- Meal entries policies
drop policy if exists "Members can view meal entries" on meal_planning.meal_entries;
create policy "Members can view meal entries"
  on meal_planning.meal_entries for select
  using (meal_planning.is_household_member(household_id));

drop policy if exists "Members can insert meal entries" on meal_planning.meal_entries;
create policy "Members can insert meal entries"
  on meal_planning.meal_entries for insert
  with check (meal_planning.is_household_member(household_id));

drop policy if exists "Members can update meal entries" on meal_planning.meal_entries;
create policy "Members can update meal entries"
  on meal_planning.meal_entries for update
  using (meal_planning.is_household_member(household_id));

drop policy if exists "Members can delete meal entries" on meal_planning.meal_entries;
create policy "Members can delete meal entries"
  on meal_planning.meal_entries for delete
  using (meal_planning.is_household_member(household_id));

-- Schema & object grants for Supabase PostgREST (authenticated users + service_role only)
grant usage on schema meal_planning to authenticated, service_role;
grant select, insert, update, delete on all tables in schema meal_planning to authenticated;
grant all on all tables in schema meal_planning to service_role;
grant execute on all functions in schema meal_planning to authenticated, service_role;

alter default privileges in schema meal_planning
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema meal_planning
  grant all on tables to service_role;
alter default privileges in schema meal_planning
  grant execute on functions to authenticated, service_role;

-- Enable Realtime broadcasts for shared live updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'meal_planning'
      and tablename = 'meal_entries'
  ) then
    alter publication supabase_realtime add table meal_planning.meal_entries;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'meal_planning'
      and tablename = 'household_members'
  ) then
    alter publication supabase_realtime add table meal_planning.household_members;
  end if;
end $$;
