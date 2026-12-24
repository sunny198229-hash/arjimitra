-- ArjiMitra: optional accounts. Paste this into the Supabase SQL editor once.
-- Row level security lets each person see only their own rows.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode text not null check (mode in ('paper', 'form', 'letter')),
  title text not null check (char_length(title) <= 200),
  language text not null,
  status text not null check (status in ('started', 'pending', 'complete')),
  progress_filled integer not null default 0,
  progress_total integer not null default 0,
  messages_json jsonb,
  form_state_json jsonb,
  analysis_json jsonb,
  letter_json jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists sessions_user_updated on public.sessions (user_id, updated_at desc);

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.profiles, public.sessions to authenticated;
