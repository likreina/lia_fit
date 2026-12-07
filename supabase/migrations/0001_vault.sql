-- Дневник пользователя: одна запись на аккаунт, содержимое зашифровано на устройстве (AES-GCM).
-- Сервер хранит только шифротекст и соль для получения ключа из пароля дневника.
create table if not exists public.vaults (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  blob       text not null check (length(blob) <= 8000000),
  salt       text not null check (length(salt) between 16 and 64),
  ver        integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.vaults enable row level security;

drop policy if exists vaults_select on public.vaults;
drop policy if exists vaults_insert on public.vaults;
drop policy if exists vaults_update on public.vaults;
drop policy if exists vaults_delete on public.vaults;
create policy vaults_select on public.vaults for select to authenticated using ((select auth.uid()) = user_id);
create policy vaults_insert on public.vaults for insert to authenticated with check ((select auth.uid()) = user_id);
create policy vaults_update on public.vaults for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy vaults_delete on public.vaults for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.vaults from anon, public;
grant select, insert, update, delete on public.vaults to authenticated;

-- Версия растёт на 1 при каждой записи: клиент пишет с условием ver = прежняя, так две вкладки не затрут друг друга.
create or replace function public.vaults_bump() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.ver := old.ver + 1; else new.ver := 1; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists vaults_bump on public.vaults;
create trigger vaults_bump before insert or update on public.vaults for each row execute function public.vaults_bump();

-- Удаление аккаунта вместе с дневником (каскад по внешнему ключу).
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from anon, public;
grant execute on function public.delete_me() to authenticated;

-- Supabase по умолчанию выдаёт authenticated также TRUNCATE/TRIGGER/REFERENCES; TRUNCATE обходит RLS — забираем.
revoke truncate, trigger, references on public.vaults from authenticated;
