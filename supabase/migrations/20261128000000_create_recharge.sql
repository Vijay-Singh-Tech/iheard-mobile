create table public.recharge_favorites (
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  activity_id text not null check (char_length(btrim(activity_id)) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (caregiver_id, activity_id)
);

create table public.recharge_feedback (
  caregiver_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null,
  activity_id text not null check (char_length(btrim(activity_id)) between 1 and 100),
  response text not null check (response in ('better', 'same', 'unsure')),
  created_at timestamptz not null default now(),
  primary key (caregiver_id, session_id)
);

alter table public.recharge_favorites enable row level security;
alter table public.recharge_feedback enable row level security;
revoke all on public.recharge_favorites, public.recharge_feedback from anon, authenticated;
grant select, insert, delete on public.recharge_favorites to authenticated;
grant select, insert on public.recharge_feedback to authenticated;

create policy "Read own Recharge favorites" on public.recharge_favorites
  for select to authenticated using ((select auth.uid()) = caregiver_id);
create policy "Add own Recharge favorites" on public.recharge_favorites
  for insert to authenticated with check ((select auth.uid()) = caregiver_id);
create policy "Remove own Recharge favorites" on public.recharge_favorites
  for delete to authenticated using ((select auth.uid()) = caregiver_id);
create policy "Read own Recharge feedback" on public.recharge_feedback
  for select to authenticated using ((select auth.uid()) = caregiver_id);
create policy "Add own Recharge feedback" on public.recharge_feedback
  for insert to authenticated with check ((select auth.uid()) = caregiver_id);
