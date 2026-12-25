-- Дневник в аккаунте, смешанный вариант (решение владельца 25.12):
-- data      — всё содержимое data.json, кроме сейфа; читает и пишет только владелец записи (RLS);
-- secret    — имя, цикл, самочувствие, БАДы, здоровье: тот же сейф, что в vault.js, но пароль — случайный
--             ключ дневника, которого сервер не видит;
-- space     — 'test' у тестовой версии сайта: она не должна читать и менять настоящий дневник;
-- key_wrap  — ключ дневника, запертый кодом восстановления (PBKDF2), код есть только у владельца.
-- Применять к базе только с согласия владельца.
create table if not exists public.diaries (
  user_id    uuid not null references auth.users (id) on delete cascade,
  space      text not null default 'main' check (space in ('main', 'test')),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and jsonb_typeof(data -> 'workouts') = 'array'
                                   and not (data -> 'profile' ? 'vault')),
  secret     jsonb check (secret is null or (secret ->> 'v' = '1' and secret ? 'c' and secret ? 'i')),
  key_wrap   jsonb not null check (key_wrap ->> 'v' = '1' and key_wrap ? 'c' and key_wrap ? 's' and key_wrap ? 'i'),
  ver        integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, space)
);

alter table public.diaries enable row level security;

drop policy if exists diaries_select on public.diaries;
drop policy if exists diaries_insert on public.diaries;
drop policy if exists diaries_update on public.diaries;
drop policy if exists diaries_delete on public.diaries;
create policy diaries_select on public.diaries for select to authenticated using ((select auth.uid()) = user_id);
create policy diaries_insert on public.diaries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy diaries_update on public.diaries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy diaries_delete on public.diaries for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.diaries from anon, public;
grant select, insert, update, delete on public.diaries to authenticated;
-- TRUNCATE обходит RLS
revoke truncate, trigger, references on public.diaries from authenticated;

-- версия +1 при каждой записи, как у public.vaults (функция из 0001_vault.sql)
drop trigger if exists diaries_bump on public.diaries;
create trigger diaries_bump before insert or update on public.diaries for each row execute function public.vaults_bump();
