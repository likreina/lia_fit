-- Открытой регистрации нет (решение владельца): учётная запись появляется только для адреса из списка.
-- Это запрет на стороне сервера: прямой запрос к Auth с публичным ключом тоже получит отказ.
-- Адрес добавляется вручную в SQL Editor и в репозиторий не попадает:
--   insert into private.invited (email) values ('адрес@пример');
-- Дополнительно в настройках Auth выключить «Allow new users to sign up».
create schema if not exists private;
revoke all on schema private from anon, authenticated, public;

create table if not exists private.invited (
  email text primary key check (email = lower(email))
);
revoke all on private.invited from anon, authenticated, public;

create or replace function private.only_invited() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (select 1 from private.invited i where i.email = lower(new.email)) then
    raise exception 'signup is closed';
  end if;
  return new;
end $$;
revoke all on function private.only_invited() from anon, authenticated, public;

-- и при смене адреса: иначе запись можно перевести на посторонний
drop trigger if exists only_invited on auth.users;
create trigger only_invited before insert or update of email on auth.users
  for each row execute function private.only_invited();
