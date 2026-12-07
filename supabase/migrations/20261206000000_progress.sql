-- One row per user holding their whole progress blob, mirroring local storage (ADR-0003, ADR-0014).
create table public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null check (pg_column_size(state) < 1000000), -- real states are a few kB; cap abuse
  updated_at timestamptz not null default now()
);

-- Row-level security: the public (anon) key is shipped in the app, so the database itself must make sure
-- each signed-in user can only see and change their own row.
alter table public.progress enable row level security;

create policy "read own progress" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own progress" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own progress" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own progress" on public.progress
  for delete to authenticated using ((select auth.uid()) = user_id);
