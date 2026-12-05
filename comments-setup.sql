-- Run this in Supabase Dashboard → SQL Editor for the TabSave comments project.
-- Public visitors can read comments. Only signed-in authors can post/delete their own.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 1000),
  rating smallint null check (rating is null or rating between 1 and 10),
  created_at timestamptz not null default now()
);

create table if not exists public.helpful_votes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table if not exists public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('Spam or advertising', 'Personal information', 'Harassment or bullying', 'Other')),
  details text null check (details is null or char_length(details) <= 500),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

alter table public.comments enable row level security;
alter table public.helpful_votes enable row level security;
alter table public.comment_reports enable row level security;
grant select on public.comments to anon, authenticated;
grant insert, delete on public.comments to authenticated;
grant select on public.helpful_votes to anon, authenticated;
grant insert, delete on public.helpful_votes to authenticated;
grant insert on public.comment_reports to authenticated;

drop policy if exists "Anyone can read comments" on public.comments;
create policy "Anyone can read comments" on public.comments for select using (true);
drop policy if exists "Signed-in users can post as themselves" on public.comments;
create policy "Signed-in users can post as themselves" on public.comments for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Authors can delete their comments" on public.comments;
create policy "Authors can delete their comments" on public.comments for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Anyone can see helpful vote totals" on public.helpful_votes;
create policy "Anyone can see helpful vote totals" on public.helpful_votes for select using (true);
drop policy if exists "Signed-in users can vote as themselves" on public.helpful_votes;
create policy "Signed-in users can vote as themselves" on public.helpful_votes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can remove their own vote" on public.helpful_votes;
create policy "Users can remove their own vote" on public.helpful_votes for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Signed-in users can report comments" on public.comment_reports;
create policy "Signed-in users can report comments" on public.comment_reports for insert to authenticated with check (auth.uid() = reporter_id);

create or replace function public.limit_comment_rate()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.comments c
    where c.user_id = new.user_id and c.created_at > now() - interval '30 seconds'
  ) then
    raise exception 'Please wait before posting again.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_rate_limit on public.comments;
create trigger comments_rate_limit before insert on public.comments
for each row execute function public.limit_comment_rate();
revoke all on function public.limit_comment_rate() from public;
