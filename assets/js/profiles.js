// Профили: «мой дневник» (data.json) и тестовый (data-test.json) — чтобы пробовать всё, не трогая настоящие записи.
// Модуль подключается первым: в тестовом профиле все данные на устройстве (ключи lia_*) хранятся отдельно
// с приставкой «t:», а запись идёт в свой файл. Общими остаются только ключ GitHub, язык и тема.
import {GH} from './github.js';

const S = Storage.prototype, get0 = S.getItem, set0 = S.setItem, del0 = S.removeItem;
const SHARED = new Set(['lia_tok', 'lia_lang', 'lia_theme', 'lia_profile', 'lia_gymcache']);
let cur = 'main';
try { cur = get0.call(localStorage, 'lia_profile') === 'test' ? 'test' : 'main'; } catch (e) { /* приватный режим */ }
export const isTest = cur === 'test';
export const PROFILES = [['main', 'Мой дневник'], ['test', 'Тестовый профиль']];
export const profile = () => cur;

if (isTest) {
  GH.p = 'data-test.json';
  const map = function (k) { return this === localStorage && typeof k === 'string' && k.startsWith('lia_') && !SHARED.has(k) ? 't:' + k : k; };
  S.getItem = function (k) { return get0.call(this, map.call(this, k)); };
  S.setItem = function (k, v) { return set0.call(this, map.call(this, k), v); };
  S.removeItem = function (k) { return del0.call(this, map.call(this, k)); };
  document.documentElement.classList.add('ptest');
}

export function switchProfile(p) {
  try { set0.call(localStorage, 'lia_profile', p); } catch (e) { /* приватный режим */ }
  location.hash = '';
  location.reload();
}
