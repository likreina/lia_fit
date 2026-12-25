-- Упражнения, рецепты и продукты из админки поверх встроенных. Читают все, пишут только администраторы.
create table if not exists public.content_items (
  kind       text not null check (kind in ('exercise', 'recipe', 'food')),
  id         text not null check (length(id) between 1 and 200 and id !~ '[<>]'),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),
  hidden     boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (kind, id)
);

create or replace function public.content_items_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- прежние значения — в общей истории правок (lang = раздел)
create or replace function public.content_items_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.content_history (key, lang, old_value, new_value, changed_by)
  values (coalesce(new.id, old.id), coalesce(new.kind, old.kind),
    case when old is null then null else jsonb_build_object('data', old.data, 'hidden', old.hidden)::text end,
    case when new is null then null else jsonb_build_object('data', new.data, 'hidden', new.hidden)::text end, auth.uid());
  return null;
end $$;
revoke all on function public.content_items_log() from anon, authenticated, public;

drop trigger if exists content_items_stamp on public.content_items;
create trigger content_items_stamp before insert or update on public.content_items
  for each row execute function public.content_items_stamp();
drop trigger if exists content_items_log on public.content_items;
create trigger content_items_log after insert or update or delete on public.content_items
  for each row execute function public.content_items_log();

alter table public.content_items enable row level security;
drop policy if exists items_read on public.content_items;
drop policy if exists items_insert on public.content_items;
drop policy if exists items_update on public.content_items;
drop policy if exists items_delete on public.content_items;
create policy items_read on public.content_items for select to anon, authenticated using (true);
create policy items_insert on public.content_items for insert to authenticated with check ((select public.is_admin()));
create policy items_update on public.content_items for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy items_delete on public.content_items for delete to authenticated using ((select public.is_admin()));

revoke all on public.content_items from anon, authenticated, public;
grant select (kind, id, data, hidden) on public.content_items to anon;
grant select, insert, update, delete on public.content_items to authenticated;
