// Шифрование дневника паролем на устройстве: gzip → AES-GCM, ключ из пароля через PBKDF2.
// Пароль и ключ никуда не отправляются. Формат blob: v1.<итерации>.<iv>.<шифротекст>.
import {fail} from './request.js';

const ITERATIONS = 600_000;
const MAX_BLOB = 8_000_000; // предел колонки vaults.blob
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (bytes, transform) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transform)).arrayBuffer());

async function keyOf(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}

export async function sealDiary(password, data) {
  if (String(password).length < 8) throw fail('weak_password');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('gzip'));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await keyOf(password, salt, ITERATIONS), plain));
  const blob = `v1.${ITERATIONS}.${b64(iv)}.${b64(sealed)}`;
  if (blob.length > MAX_BLOB) throw fail('too_large');
  return {blob, salt: b64(salt)};
}

export async function openDiary(password, {blob, salt}) {
  const [v, n, iv, sealed] = String(blob).split('.');
  const iterations = Number(n);
  if (v !== 'v1' || !sealed || !(iterations >= 100_000 && iterations <= 2_000_000)) throw fail('bad_format');
  let plain;
  try {
    plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(iv)}, await keyOf(password, unb64(salt), iterations), unb64(sealed));
  } catch (e) { throw fail('bad_password'); }
  return JSON.parse(new TextDecoder().decode(await pipe(plain, new DecompressionStream('gzip'))));
}
