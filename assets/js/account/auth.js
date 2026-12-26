// Вход по одноразовому коду из письма. Пока не подключён к приложению (issue #161, COM-04).
import {request, fail} from './request.js';

const KEY = 'lia_account';
const mail = e => String(e).trim().toLowerCase();
// ответ проверки Turnstile — только если она включена; без него тело запроса прежнее
const captcha = token => token ? {gotrue_meta_security: {captcha_token: token}} : {};

export function createAuth({url, key, fetch, storage, now = Date.now}) {
  const cfg = {url, key, fetch};
  let refreshing = null;
  const read = () => { try { return JSON.parse(storage.getItem(KEY)); } catch (e) { return null; } };
  const clear = () => storage.removeItem(KEY);
  const keep = s => storage.setItem(KEY, JSON.stringify({
    access: s.access_token, refresh: s.refresh_token, until: now() + s.expires_in * 1000,
    user: {id: s.user.id, email: s.user.email},
  }));

  async function refresh(old) {
    let s;
    try {
      s = await request(cfg, '/auth/v1/token?grant_type=refresh_token', {body: {refresh_token: old.refresh}});
    } catch (e) {
      // 400/401/403 — сеанс отозван. Сеть и сбой сервера входом не управляют.
      if ([400, 401, 403].includes(e.status) && read()?.refresh === old.refresh) { clear(); e.refreshLost = true; }
      throw e;
    }
    // пока ждали ответ, пользователь мог выйти
    if (read()?.refresh !== old.refresh) throw fail('signed_out');
    keep(s);
    return s.access_token;
  }
  async function token() {
    const s = read();
    if (!s) throw fail('signed_out');
    if (s.until - now() > 60_000) return s.access;
    refreshing ||= refresh(s).finally(() => { refreshing = null; });
    return refreshing;
  }

  return {
    user: () => read()?.user ?? null,
    token,
    // регистрации нет: код получает только уже заведённая учётная запись (supabase/migrations/0003)
    sendCode: (email, check) => request(cfg, '/auth/v1/otp', {body: {email: mail(email), create_user: false, ...captcha(check)}}),
    async verifyCode(email, code) {
      keep(await request(cfg, '/auth/v1/verify', {body: {type: 'email', email: mail(email), token: String(code).trim()}}));
      return read().user;
    },
    // Регистрация только по приглашению: чужой адрес отклоняет триггер в базе (supabase/migrations/0003).
    // true — вошли сразу, false — сначала надо подтвердить почту по ссылке из письма.
    async signUp(email, password, check) {
      const s = await request(cfg, '/auth/v1/signup', {body: {email: mail(email), password, ...captcha(check)}});
      if (!s?.access_token) return false;
      keep(s);
      return true;
    },
    // вход в админку: учётную запись заводит владелец в кабинете Supabase, регистрации здесь нет
    async signInPassword(email, password, check) {
      keep(await request(cfg, '/auth/v1/token?grant_type=password', {body: {email: mail(email), password, ...captcha(check)}}));
      return read().user;
    },
    async signOut() {
      const s = read();
      clear();
      if (s) await request(cfg, '/auth/v1/logout?scope=local', {token: s.access}).catch(() => {});
    },
    async deleteAccount() {
      await request(cfg, '/rest/v1/rpc/delete_me', {token: await token(), body: {}});
      clear();
    },
  };
}
