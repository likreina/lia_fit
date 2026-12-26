-- Подписки и лента (описание владельца 26.12: PR03, FE01–FE05). Учётные записи — только по приглашению (0003).
-- Пост хранит выбранный снимок, а не ссылку на дневник: правка дневника ничего нового не раскрывает.
-- Применять к базе только с согласия владельца.
create table if not exists public.community_follows (
  follower uuid not null references auth.users (id) on delete cascade,
  followee uuid not null references auth.users (id) on delete cascade,
  space    text not null default 'main' check (space in ('main', 'test')),
  primary key (follower, followee, space),
  check (follower <> followee)
);
create table if not exists public.community_posts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  space      text not null default 'main' check (space in ('main', 'test')),
  body       text not null default '' check (length(body) <= 1000),
  items      jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 40 and length(items::text) <= 8000),
  audience   text not null default 'me' check (audience in ('me', 'followers', 'all')),
  created_at timestamptz not null default now(),
  check (body <> '' or jsonb_array_length(items) > 0)
);
create index if not exists community_posts_feed on public.community_posts (space, created_at desc);

alter table public.community_follows enable row level security;
alter table public.community_posts enable row level security;

drop policy if exists community_follows_select on public.community_follows;
drop policy if exists community_follows_insert on public.community_follows;
drop policy if exists community_follows_delete on public.community_follows;
create policy community_follows_select on public.community_follows for select to authenticated
  using ((select auth.uid()) in (follower, followee));
-- подписаться можно только на показанный профиль
create policy community_follows_insert on public.community_follows for insert to authenticated with check (
  (select auth.uid()) = follower and exists (select 1 from public.community_profiles p
    where p.user_id = followee and p.space = community_follows.space and p.visible));
-- отписаться самому или убрать своего подписчика
create policy community_follows_delete on public.community_follows for delete to authenticated
  using ((select auth.uid()) in (follower, followee));

drop policy if exists community_posts_select on public.community_posts;
drop policy if exists community_posts_insert on public.community_posts;
drop policy if exists community_posts_delete on public.community_posts;
-- чужой пост виден, только пока профиль автора показан
create policy community_posts_select on public.community_posts for select to authenticated using (
  (select auth.uid()) = user_id or (
    exists (select 1 from public.community_profiles p where p.user_id = community_posts.user_id and p.space = community_posts.space and p.visible)
    and (audience = 'all' or (audience = 'followers' and exists (select 1 from public.community_follows f
      where f.followee = community_posts.user_id and f.follower = (select auth.uid()) and f.space = community_posts.space)))));
create policy community_posts_insert on public.community_posts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy community_posts_delete on public.community_posts for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.community_follows, public.community_posts from anon, authenticated, public;
grant select, insert, delete on public.community_follows, public.community_posts to authenticated;
