-- Launch: who wants AI mock interviews, and in-app feedback. Read both in the Supabase dashboard (Table Editor).

-- One row per signed-in user who asked to be told when AI interviews launch. The email comes from their
-- sign-in token, not from the app, so it can't be spoofed.
create table public.waitlist (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  email text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
create policy "join the waitlist" on public.waitlist
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "see own waitlist entry" on public.waitlist
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "leave the waitlist" on public.waitlist
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Feedback from anyone, signed in or not. Write-only from the app: nobody can read others' feedback.
create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  message text not null check (char_length(message) between 1 and 4000),
  page text check (char_length(page) <= 200), -- where it was sent from, e.g. a problem id
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "send feedback" on public.feedback
  for insert to anon, authenticated with check (user_id is null or user_id = (select auth.uid()));
