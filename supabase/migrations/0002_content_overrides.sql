-- Точечные правки текстов из админки (admin/). Читают все, пишут только администраторы.

-- Кто администратор. Строку добавляет владелец проекта в кабинете Supabase; из приложения таблица недоступна.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated, public;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;

-- key — русская строка из assets/i18n/ru.txt, value — новый текст на языке lang.
create table if not exists public.content_overrides (
  key        text not null check (length(key) between 1 and 4000),
  lang       text not null check (lang in ('ru', 'en', 'de')),
  value      text not null check (length(value) between 1 and 2000 and value !~ '[<>]'),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (key, lang)
);

-- Прежние значения: чтобы вернуть случайно испорченный текст.
create table if not exists public.content_history (
  id         bigint generated always as identity primary key,
  key        text not null,
  lang       text not null,
  old_value  text,
  new_value  text,
  changed_at timestamptz not null default now(),
  changed_by uuid
);

create or replace function public.content_overrides_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create or replace function public.content_overrides_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.content_history (key, lang, old_value, new_value, changed_by)
  values (coalesce(new.key, old.key), coalesce(new.lang, old.lang), old.value, new.value, auth.uid());
  return null;
end $$;
revoke all on function public.content_overrides_log() from anon, authenticated, public;

drop trigger if exists content_overrides_stamp on public.content_overrides;
create trigger content_overrides_stamp before insert or update on public.content_overrides
  for each row execute function public.content_overrides_stamp();
drop trigger if exists content_overrides_log on public.content_overrides;
create trigger content_overrides_log after insert or update or delete on public.content_overrides
  for each row execute function public.content_overrides_log();

alter table public.content_overrides enable row level security;
alter table public.content_history enable row level security;

drop policy if exists content_read on public.content_overrides;
drop policy if exists content_insert on public.content_overrides;
drop policy if exists content_update on public.content_overrides;
drop policy if exists content_delete on public.content_overrides;
drop policy if exists history_read on public.content_history;
create policy content_read on public.content_overrides for select to anon, authenticated using (true);
create policy content_insert on public.content_overrides for insert to authenticated with check ((select public.is_admin()));
create policy content_update on public.content_overrides for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy content_delete on public.content_overrides for delete to authenticated using ((select public.is_admin()));
-- анониму — только ключ, язык и текст: кто и когда правил, не видно
create policy history_read on public.content_history for select to authenticated using ((select public.is_admin()));

revoke all on public.content_overrides, public.content_history from anon, authenticated, public;
grant select (key, lang, value) on public.content_overrides to anon;
grant select, insert, update, delete on public.content_overrides to authenticated;
grant select on public.content_history to authenticated;
