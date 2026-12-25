// Ключи личной части дневника в аккаунте (смешанный вариант, решение владельца 25.12).
// Тренировки, замеры и питание лежат в аккаунте без отдельного пароля, их защищают правила базы.
// Имя, цикл, самочувствие, БАДы и ограничения по здоровью шифруются случайным ключом дневника.
// Ключ хранится на устройстве, а в базе лежит только его копия, запертая кодом восстановления.
// Код показывается владельцу один раз и никуда не отправляется. Без кода и без устройства
// с ключом личную часть не открыть: это и есть защита.
import {fail} from './request.js';

const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(String(s)), c => c.charCodeAt(0));
const ITERATIONS = 600_000;
// Crockford base32: без I, L, O, U — их легко спутать при переписывании с бумаги
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Код восстановления: 160 случайных бит, 32 знака группами по 4 через дефис. */
export function newRecoveryCode(random = n => crypto.getRandomValues(new Uint8Array(n))) {
  const bytes = random(20);
  let bits = 0, acc = 0, out = '';
  for (const b of bytes) {
    acc = (acc << 8) | b; bits += 8;
    while (bits >= 5) { bits -= 5; out += ALPHABET[(acc >> bits) & 31]; }
  }
  return out.match(/.{4}/g).join('-');
}

/** Как человек перепишет код: регистр, пробелы, дефисы и похожие буквы не важны. */
export function normalizeCode(code) {
  const s = String(code ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== 32 || [...s].some(c => !ALPHABET.includes(c))) throw fail('bad_code');
  return s;
}

export const newDataKey = () => crypto.getRandomValues(new Uint8Array(32));

const aes = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, use);
async function codeKey(code, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', te.encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}

/** Копия ключа дневника, запертая кодом восстановления: её можно хранить в базе. */
export async function wrapDataKey(raw, code, {iterations = ITERATIONS} = {}) {
  if (!(raw instanceof Uint8Array) || raw.length !== 32) throw fail('bad_key');
  const s = crypto.getRandomValues(new Uint8Array(16)), i = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: i}, await codeKey(code, s, iterations), raw));
  return {v: 1, n: iterations, s: b64(s), i: b64(i), c: b64(c)};
}

export async function unwrapDataKey(wrap, code) {
  const n = Number(wrap?.n);
  if (wrap?.v !== 1 || !(n >= 100_000 && n <= 2_000_000) || !wrap.c) throw fail('bad_format');
  const key = await codeKey(code, unb64(wrap.s), n);
  let raw;
  try { raw = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(wrap.i)}, key, unb64(wrap.c))); }
  catch (e) { throw fail('bad_code'); }
  if (raw.length !== 32) throw fail('bad_format');
  return raw;
}

/** Личная часть дневника (те же ключи, что в сейфе vault.js) → шифротекст для базы. */
export async function sealSecret(raw, values, ts = Date.now()) {
  const i = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: i}, await aes(raw, ['encrypt']), te.encode(JSON.stringify(values))));
  return {v: 2, i: b64(i), c: b64(c), ts};
}

export async function openSecret(raw, secret) {
  if (secret?.v !== 2 || !secret.c) throw fail('bad_format');
  try {
    const p = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(secret.i)}, await aes(raw, ['decrypt']), unb64(secret.c));
    return JSON.parse(td.decode(p));
  } catch (e) { throw fail('bad_key'); }
}

export const encodeKey = raw => b64(raw);
export const decodeKey = s => { const raw = unb64(s); if (raw.length !== 32) throw fail('bad_key'); return raw; };
