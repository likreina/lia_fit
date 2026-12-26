-- Бадди (BD01–BD07): анкета поиска партнёра и заявки «Предложить тренировку». Учётные записи — только по приглашению (0003).
-- Участие в поиске включается отдельно от показа профиля, поэтому имя копируется в анкету и сверяется базой.
-- Применять к базе только с согласия владельца.
create table if not exists public.buddy_cards (
  user_id  uuid not null references auth.users (id) on delete cascade,
  space    text not null default 'main' check (space in ('main', 'test')),
  nick     text not null check (length(nick) between 3 and 24),
  status   text not null default 'hidden' check (status in ('seek', 'pause', 'hidden')),
  city     text not null check (length(city) between 1 and 60),
  district text not null default '' check (length(district) <= 60),
  sports   text[] not null check (cardinality(sports) between 1 and 20 and length(sports::text) <= 400),
  exp      text not null default '' check (exp in ('', 'new', 'y1', 'y3', 'y3p')),
  goal     text not null default '' check (length(goal) <= 100),
  days     smallint[] not null default '{}' check (cardinality(days) <= 7 and days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  time_from smallint not null default 18 check (time_from between 0 and 23),
  time_to   smallint not null default 21 check (time_to between 1 and 24),
  tz       text not null default '' check (length(tz) <= 60),
  regular  boolean not null default true,
  primary key (user_id, space),
  check (time_to > time_from)
);
create table if not exists public.buddy_requests (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references auth.users (id) on delete cascade,
  to_user    uuid not null references auth.users (id) on delete cascade,
  space      text not null default 'main' check (space in ('main', 'test')),
  from_nick  text not null check (length(from_nick) <= 24),
  to_nick    text not null check (length(to_nick) <= 24),
  sport      text not null check (length(sport) <= 30),
  when_text  text not null default '' check (length(when_text) <= 100),
  hello      text not null default '' check (length(hello) <= 200),
  status     text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'withdrawn', 'ended')),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
-- одна заявка на пару в любую сторону: повторные и встречные не плодятся
create unique index if not exists buddy_requests_pair on public.buddy_requests (space, least(from_user, to_user), greatest(from_user, to_user));

alter table public.buddy_cards enable row level security;
alter table public.buddy_requests enable row level security;

drop policy if exists buddy_cards_select on public.buddy_cards;
drop policy if exists buddy_cards_insert on public.buddy_cards;
drop policy if exists buddy_cards_update on public.buddy_cards;
drop policy if exists buddy_cards_delete on public.buddy_cards;
create policy buddy_cards_select on public.buddy_cards for select to authenticated using ((select auth.uid()) = user_id or status = 'seek');
create policy buddy_cards_insert on public.buddy_cards for insert to authenticated with check (
  (select auth.uid()) = user_id and nick = (select p.nick from public.community_profiles p where p.user_id = (select auth.uid()) and p.space = buddy_cards.space));
create policy buddy_cards_update on public.buddy_cards for update to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id and nick = (select p.nick from public.community_profiles p where p.user_id = (select auth.uid()) and p.space = buddy_cards.space));
create policy buddy_cards_delete on public.buddy_cards for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists buddy_requests_select on public.buddy_requests;
drop policy if exists buddy_requests_insert on public.buddy_requests;
drop policy if exists buddy_requests_update on public.buddy_requests;
create policy buddy_requests_select on public.buddy_requests for select to authenticated using ((select auth.uid()) in (from_user, to_user));
-- только тому, кто сейчас ищет партнёра, и под своим именем
create policy buddy_requests_insert on public.buddy_requests for insert to authenticated with check (
  (select auth.uid()) = from_user and status = 'sent'
  and from_nick = (select p.nick from public.community_profiles p where p.user_id = (select auth.uid()) and p.space = buddy_requests.space)
  and exists (select 1 from public.buddy_cards c where c.user_id = to_user and c.space = buddy_requests.space and c.status = 'seek' and c.nick = to_nick));
-- получатель отвечает, отправитель отзывает, принятое знакомство может завершить любой из двоих
create policy buddy_requests_update on public.buddy_requests for update to authenticated
  using ((select auth.uid()) in (from_user, to_user) and status in ('sent', 'accepted'))
  with check (
    ((select auth.uid()) = to_user and status in ('accepted', 'declined'))
    or ((select auth.uid()) = from_user and status = 'withdrawn')
    or ((select auth.uid()) in (from_user, to_user) and status = 'ended'));

revoke all on public.buddy_cards, public.buddy_requests from anon, authenticated, public;
grant select, insert, update, delete on public.buddy_cards to authenticated;
grant select, insert on public.buddy_requests to authenticated;
grant update (status) on public.buddy_requests to authenticated;
