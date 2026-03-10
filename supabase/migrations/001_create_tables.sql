-- Tabinator Supabase Schema
-- Run this in the Supabase SQL editor or via `supabase db push`

-- ── Extensions ────────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── Profiles ──────────────────────────────────────────────────────────────────
create table if not exists profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  email                text not null,
  display_name         text,
  avatar_url           text,
  default_skill_level  text not null default 'intermediate'
                         check (default_skill_level in ('beginner','intermediate','advanced')),
  default_tuning       text not null default 'standard',
  tab_count            int  not null default 0,
  created_at           timestamptz not null default now()
);

-- Auto-create a profile row on sign-up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Saved Tabs ────────────────────────────────────────────────────────────────
create table if not exists saved_tabs (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references profiles(id) on delete cascade,
  title        text not null,
  artist       text,
  skill_level  text not null check (skill_level in ('beginner','intermediate','advanced')),
  tuning       text not null default 'standard',
  capo         int  not null default 0 check (capo between 0 and 12),
  tab_data     jsonb not null,   -- Full GuitarTab JSON
  is_favorite  boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger saved_tabs_updated_at
  before update on saved_tabs
  for each row execute procedure public.update_updated_at();

-- Auto-increment profile tab_count
create or replace function public.increment_tab_count()
returns trigger language plpgsql as $$
begin
  update profiles set tab_count = tab_count + 1 where id = new.user_id;
  return new;
end;
$$;

create trigger on_tab_created
  after insert on saved_tabs
  for each row execute procedure public.increment_tab_count();

create or replace function public.decrement_tab_count()
returns trigger language plpgsql as $$
begin
  update profiles set tab_count = greatest(tab_count - 1, 0) where id = old.user_id;
  return old;
end;
$$;

create trigger on_tab_deleted
  after delete on saved_tabs
  for each row execute procedure public.decrement_tab_count();

-- ── Row-Level Security ────────────────────────────────────────────────────────
alter table profiles   enable row level security;
alter table saved_tabs enable row level security;

-- Profiles: users can only read/write their own
create policy "profiles: own row only"
  on profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Saved tabs: users can only access their own tabs
create policy "saved_tabs: own tabs only"
  on saved_tabs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── Indexes ───────────────────────────────────────────────────────────────────
create index if not exists idx_saved_tabs_user_id    on saved_tabs(user_id);
create index if not exists idx_saved_tabs_created_at on saved_tabs(created_at desc);
create index if not exists idx_saved_tabs_favorite   on saved_tabs(user_id, is_favorite)
  where is_favorite = true;
