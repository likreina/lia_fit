// Личные данные (имя, цикл, БАДы, ограничения по здоровью) синхронизируются между устройствами
// через data.json, но только в зашифрованном виде: AES-GCM, ключ выводится из ключа GitHub (PBKDF2).
// data.json публичный — без ключа там видна лишь «каша» из символов.
const KEYS = ['lia_name', 'lia_cycle', 'lia_well', 'lia_supps', 'lia_health', 'lia_disc'];
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* приватный режим */ } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* приватный режим */ } }};
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let onTouch = null;
export const setOnTouch = f => { onTouch = f; };
export const canVault = () => typeof crypto !== 'undefined' && !!crypto.subtle;
// отметить, что личные данные изменились на этом устройстве
export function touchLocal() { ls.set('lia_vts', String(Date.now())); onTouch && onTouch(); }
export function localStamp() {
  const t = +ls.get('lia_vts') || 0;
  if (t) return t;
  // данные были заведены до появления синхронизации — считаем их самыми старыми
  return KEYS.some(k => k !== 'lia_disc' && ls.get(k)) ? 1 : 0;
}
async function keyOf(tok, salt) {
  const m = await crypto.subtle.importKey('raw', te.encode(tok.trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256'}, m, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
export async function seal(tok, ts = localStamp() || Date.now()) {
  const o = {};
  for (const k of KEYS) { const v = ls.get(k); if (v != null) o[k] = v; }
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await keyOf(tok, salt), te.encode(JSON.stringify(o)));
  return {v: 1, s: b64(salt), i: b64(iv), c: b64(c), ts};
}
export async function unseal(tok, x) {
  const p = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(x.i)}, await keyOf(tok, unb64(x.s)), unb64(x.c));
  return JSON.parse(td.decode(p));
}
// Свести локальные данные с сейфом из data.json.
// → {pulled:true} — на этом устройстве обновились данные; {push:сейф} — сейф надо записать; null — всё совпадает
export async function reconcile(tok, vault) {
  if (!tok || !canVault()) return null;
  const lts = localStamp();
  if (vault && vault.c && vault.ts > lts) {
    let o;
    try { o = await unseal(tok, vault); } catch (e) { return {failed: true}; }
    for (const k of KEYS) { if (o[k] != null) ls.set(k, o[k]); else if (k !== 'lia_disc') ls.del(k); }
    ls.set('lia_vts', String(vault.ts));
    return {pulled: true};
  }
  if (lts && (!vault || !vault.c || lts > vault.ts)) {
    const ts = lts === 1 ? Date.now() : lts;
    ls.set('lia_vts', String(ts));
    return {push: await seal(tok, ts)};
  }
  return null;
}
