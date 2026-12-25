import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog, search, problem} from '../../assets/js/admin/overrides.js';
import {localStore, supabaseStore} from '../../assets/js/admin/store.js';
import {group, refresh, cached} from '../../assets/js/content-overrides.js';
import {createAuth} from '../../assets/js/account/auth.js';

const mem = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };
const rows = catalog(['Ещё', 'Подход {0} из {1}', 'Ещё'], ['More', 'Set {0} of {1}', 'More'], ['Mehr', 'Satz {0} von {1}', 'Mehr']);

test('каталог без повторов; поиск по любому языку, ё = е, с учётом правок', () => {
  assert.equal(rows.length, 2);
  assert.equal(search(rows, 'еще', {}).total, 1);
  assert.equal(search(rows, 'mehr', {}).total, 1);
  assert.equal(search(rows, 'другое', {'Ещё': {ru: 'Другое'}}).total, 1);
  assert.equal(search(rows, '', {'Ещё': {ru: 'Другое'}}, {onlyEdited: true}).total, 1);
});

test('проверки нового текста', () => {
  const row = rows[1];
  assert.equal(problem(row, 'ru', 'Сет {0} из {1}'), null);
  assert.match(problem(row, 'ru', 'Сет {0}'), /подстановки/);
  assert.match(problem(row, 'ru', '  '), /пустой/);
  assert.match(problem(row, 'ru', '<b>{0} {1}</b>'), /разметки/);
  assert.match(problem(rows[0], 'ru', 'Идеальный план', ['идеальн']), /запрещён/);
  assert.equal(problem(rows[0], 'en', 'More {x|y}'), null);
});

test('черновик в браузере: сохранить и вернуть', async () => {
  const s = localStore(mem());
  await s.save('Ещё', 'ru', 'Дальше');
  assert.deepEqual(await s.load(), {'Ещё': {ru: 'Дальше'}});
  await s.reset('Ещё', 'ru');
  assert.deepEqual(await s.load(), {});
});

test('база: запись с токеном и upsert, удаление только своей строки', async () => {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, o}); return {ok: true, status: 200, text: async () => ''}; };
  const s = supabaseStore({url: 'https://db', key: 'pk', fetch, auth: {token: async () => 'jwt'}});
  await s.save('Ещё & всё', 'ru', 'Дальше');
  await s.reset('Ещё & всё', 'ru');
  assert.equal(calls[0].o.headers.Authorization, 'Bearer jwt');
  assert.match(calls[0].o.headers.Prefer, /merge-duplicates/);
  assert.equal(calls[1].o.method, 'DELETE');
  assert.equal(calls[1].url, `https://db/rest/v1/content_overrides?key=eq.${encodeURIComponent('Ещё & всё')}&lang=eq.ru`);
});

test('правки на сайте: разметка и круговые замены отброшены, без сети остаётся копия', async () => {
  assert.deepEqual(group([{key: 'А', lang: 'ru', value: 'Б'}, {key: 'Б', lang: 'ru', value: 'В'},
    {key: 'Г', lang: 'ru', value: '<i>'}, {key: 'Д', lang: 'fr', value: 'x'}]), {ru: {'Б': 'В'}});
  const storage = mem(), db = {url: 'https://db', key: 'pk'};
  await refresh(db, {storage, fetch: async () => ({ok: true, json: async () => [{key: 'А', lang: 'ru', value: 'Б'}]})});
  await refresh(db, {storage, fetch: async () => { throw new Error('offline'); }});
  assert.deepEqual(cached('ru', storage), {'А': 'Б'});
  assert.equal(cached('en', storage), null);
});

test('вход: ответ Turnstile уходит только когда проверка включена', async () => {
  const bodies = [];
  const fetch = async (url, o) => { bodies.push(JSON.parse(o.body)); return {ok: true, status: 200, text: async () => JSON.stringify({access_token: 'a', refresh_token: 'r', expires_in: 3600, user: {id: '1', email: 'a@b.c'}})}; };
  const auth = createAuth({url: 'https://db', key: 'pk', fetch, storage: mem()});
  await auth.signInPassword('A@b.c ', 'pw');
  await auth.signInPassword('a@b.c', 'pw', 'tok');
  assert.deepEqual(bodies[0], {email: 'a@b.c', password: 'pw'});
  assert.deepEqual(bodies[1].gotrue_meta_security, {captcha_token: 'tok'});
});

test('вход в админку: понятный текст ошибки и проверка от ботов решается сервером', async () => {
  const {explain, captchaGate} = await import('../../assets/js/admin/login.js');
  assert.match(explain({status: 400, code: 'invalid_credentials'}), /Неверная почта или пароль/);
  assert.match(explain({status: 400, code: 'captcha_failed'}), /Проверка от ботов не прошла/);
  assert.match(explain({status: 429, code: 'over_request_rate_limit'}), /Слишком много попыток/);
  assert.match(explain({status: 400}, true), /связаться с базой/);
  assert.match(explain({code: 'signed_out'}), /Вход закончился/);
  assert.match(explain({status: 403}), /нет прав/);
  assert.deepEqual(captchaGate('off', ''), {send: true, token: undefined});
  assert.equal(captchaGate('wait', '').send, false);
  assert.deepEqual(captchaGate('ready', 'tok'), {send: true, token: 'tok'});
  // виджет не загрузился или не работает на этом адресе — форма не блокируется, без ответа
  assert.deepEqual(captchaGate('failed', ''), {send: true, token: undefined});
});
