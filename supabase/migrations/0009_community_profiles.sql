-- Профиль сообщества (описание владельца 26.12, PR01–PR02). Дневник сюда не попадает: только то,
-- что человек сам вписал. По умолчанию профиль скрыт; видимый читают только вошедшие участники,
-- а учётная запись по-прежнему есть только у приглашённых (0003).
-- Применять к базе только с согласия владельца.
create table if not exists public.community_profiles (
  user_id uuid not null references auth.users (id) on delete cascade,
  space   text not null default 'main' check (space in ('main', 'test')),
  nick    text not null check (nick = btrim(nick) and length(nick) between 3 and 24),
  city    text not null default '' check (length(city) <= 60),
  about   text not null default '' check (length(about) <= 300),
  goals   text not null default '' check (length(goals) <= 200),
  exp     text not null default '' check (exp in ('', 'new', 'y1', 'y3', 'y3p')),
  sports  text[] not null default '{}' check (cardinality(sports) <= 20),
  -- маленькое фото прямо в строке: без отдельного хранилища файлов и его прав
  photo   text not null default '' check (photo = '' or (photo like 'data:image/jpeg;base64,%' and length(photo) <= 80000)),
  visible boolean not null default false,
  primary key (user_id, space)
);
create unique index if not exists community_profiles_nick on public.community_profiles (space, lower(nick));

alter table public.community_profiles enable row level security;

drop policy if exists community_profiles_select on public.community_profiles;
drop policy if exists community_profiles_insert on public.community_profiles;
drop policy if exists community_profiles_update on public.community_profiles;
drop policy if exists community_profiles_delete on public.community_profiles;
create policy community_profiles_select on public.community_profiles for select to authenticated using (visible or (select auth.uid()) = user_id);
create policy community_profiles_insert on public.community_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy community_profiles_update on public.community_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy community_profiles_delete on public.community_profiles for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.community_profiles from anon, authenticated, public;
grant select, insert, update, delete on public.community_profiles to authenticated;

-- роли видны другим только вместе с видимым профилем
drop policy if exists account_roles_select_visible on public.account_roles;
create policy account_roles_select_visible on public.account_roles for select to authenticated using (
  exists (select 1 from public.community_profiles p
          where p.user_id = account_roles.user_id and p.space = account_roles.space and p.visible));
