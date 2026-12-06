// Профили: «мой дневник» (data.json) и тестовый (data-test.json) — чтобы пробовать всё, не трогая настоящие записи.
// Модуль подключается первым: в тестовом профиле все данные на устройстве (ключи lia_*) хранятся отдельно
// с приставкой «t:», а запись идёт в свой файл. Общими остаются только ключ GitHub, язык и тема.
import {GH} from './github.js';

const S = Storage.prototype, get0 = S.getItem, set0 = S.setItem, del0 = S.removeItem;
// Свои профили (создаются в меню профиля в шапке): id «p-…», свой файл data-<id>.json и приставка «<id>:».
const SHARED = new Set(['lia_tok', 'lia_lang', 'lia_theme', 'lia_profile', 'lia_profiles', 'lia_gymcache']);
const ls0 = k => { try { return get0.call(localStorage, k); } catch (e) { return null; } };
export function customProfiles() { try { const a = JSON.parse(ls0('lia_profiles') || '[]'); return Array.isArray(a) ? a.filter(x => x && /^p-[a-z0-9]+$/.test(x.id) && x.name) : []; } catch (e) { return []; } }
let cur = 'main';
{ const v = ls0('lia_profile'); cur = v === 'test' || customProfiles().some(x => x.id === v) ? v : 'main'; }
export const isTest = cur === 'test';
export const isMain = cur === 'main';
export const PROFILES = [['main', 'Мой дневник'], ['test', 'Тестовый профиль']];
export const profile = () => cur;

if (!isMain) {
  const pre = isTest ? 't:' : cur + ':';
  GH.p = isTest ? 'data-test.json' : `data-${cur}.json`;
  const map = function (k) { return this === localStorage && typeof k === 'string' && k.startsWith('lia_') && !SHARED.has(k) ? pre + k : k; };
  S.getItem = function (k) { return get0.call(this, map.call(this, k)); };
  S.setItem = function (k, v) { return set0.call(this, map.call(this, k), v); };
  S.removeItem = function (k) { return del0.call(this, map.call(this, k)); };
  document.documentElement.classList.add('ptest');
}

// Имя владельца основного дневника (ключ без приставки профиля) — для списка профилей
export const mainName = () => ls0('lia_name') || '';

export function addProfile(name) {
  const id = 'p-' + Date.now().toString(36), list = [...customProfiles(), {id, name: String(name).trim().slice(0, 40)}];
  try { set0.call(localStorage, 'lia_profiles', JSON.stringify(list)); } catch (e) { /* приватный режим */ }
  return id;
}
export function switchProfile(p) {
  try { set0.call(localStorage, 'lia_profile', p); } catch (e) { /* приватный режим */ }
  location.hash = '';
  location.reload();
}
