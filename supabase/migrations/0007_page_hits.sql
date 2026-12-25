-- Посещения без личных данных: только счётчики по дням. Ни адреса, ни идентификатора устройства здесь нет.
create table if not exists public.page_hits (
  day      date not null,
  site     text not null check (site in ('main', 'test')),
  page     text not null check (page in ('landing', 'app')),
  views    integer not null default 0,
  visitors integer not null default 0,
  primary key (day, site, page)
);
alter table public.page_hits enable row level security;
drop policy if exists hits_read on public.page_hits;
create policy hits_read on public.page_hits for select to authenticated using ((select public.is_admin()));
revoke all on public.page_hits from anon, authenticated, public;
grant select on public.page_hits to authenticated;

-- Писать напрямую нельзя: только +1 к сегодняшней строке.
create or replace function public.hit(site text, page text, first boolean) returns void
language sql security definer set search_path = '' as $$
  insert into public.page_hits as h (day, site, page, views, visitors)
  values ((now() at time zone 'utc')::date, hit.site, hit.page, 1, case when hit.first then 1 else 0 end)
  on conflict (day, site, page) do update set views = h.views + 1, visitors = h.visitors + excluded.visitors
$$;
revoke all on function public.hit(text, text, boolean) from public;
grant execute on function public.hit(text, text, boolean) to anon, authenticated;

-- Картинки из админки: открытое чтение, загрузка только администратором.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('content', 'content', true, 1048576, array['image/webp'])
on conflict (id) do nothing;
drop policy if exists content_images_insert on storage.objects;
create policy content_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'content' and (select public.is_admin()));
