// Вход по одноразовому коду из письма. Пока не подключён к приложению (issue #161, COM-04).
import {request, fail} from './request.js';

const KEY = 'lia_account';
const mail = e => String(e).trim().toLowerCase();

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
      if ([400, 401, 403].includes(e.status) && read()?.refresh === old.refresh) clear();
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
    // createUser=false: код получают только заранее добавленные люди (ты и тестировщики)
    sendCode: (email, {createUser = false} = {}) => request(cfg, '/auth/v1/otp', {body: {email: mail(email), create_user: createUser}}),
    async verifyCode(email, code) {
      keep(await request(cfg, '/auth/v1/verify', {body: {type: 'email', email: mail(email), token: String(code).trim()}}));
      return read().user;
    },
    // вход в админку: учётную запись заводит владелец в кабинете Supabase, регистрации здесь нет
    async signInPassword(email, password) {
      keep(await request(cfg, '/auth/v1/token?grant_type=password', {body: {email: mail(email), password}}));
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
