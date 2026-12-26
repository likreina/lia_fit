-- Роли пользователя (решение владельца 26.12): спортсмен, тренер, клиент зала, можно несколько и менять.
-- Регистрация остаётся закрытой: учётная запись появляется только для адреса из private.invited (0003).
-- Роль ничего не открывает в чужих дневниках: доступ тренера к клиенту будет отдельным согласием.
-- space — как у public.diaries: тестовая версия сайта не меняет роли основной.
-- Применять к базе только с согласия владельца.
create table if not exists public.account_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  space   text not null default 'main' check (space in ('main', 'test')),
  roles   text[] not null check (cardinality(roles) between 1 and 3 and roles <@ array['athlete', 'coach', 'client']),
  primary key (user_id, space)
);

alter table public.account_roles enable row level security;

drop policy if exists account_roles_select on public.account_roles;
drop policy if exists account_roles_insert on public.account_roles;
drop policy if exists account_roles_update on public.account_roles;
create policy account_roles_select on public.account_roles for select to authenticated using ((select auth.uid()) = user_id);
create policy account_roles_insert on public.account_roles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy account_roles_update on public.account_roles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.account_roles from anon, authenticated, public;
grant select, insert, update on public.account_roles to authenticated;
