// Профили: «мой дневник» (data.json) и тестовый (data-test.json) — чтобы пробовать всё, не трогая настоящие записи.
// Модуль подключается первым: в тестовом профиле все данные на устройстве (ключи lia_*) хранятся отдельно
// с приставкой «t:», а запись идёт в свой файл. Общими остаются только ключ GitHub, язык и тема.
import {GH} from './github.js';
import {demoData} from './demo.js';
import {pickLang} from './i18n.js';

const S = Storage.prototype, get0 = S.getItem, set0 = S.setItem, del0 = S.removeItem;
// Свои профили (создаются в меню профиля в шапке): id «p-…», свой файл data-<id>.json и приставка «<id>:».
const SHARED0 = ['lia_account', 'lia_tok', 'lia_lang', 'lia_theme', 'lia_profile', 'lia_profiles', 'lia_gymcache'];
const ls0 = k => { try { return get0.call(localStorage, k); } catch (e) { return null; } };
export function customProfiles() { if (document.documentElement.dataset.channel === 'test') return []; try { const a = JSON.parse(ls0('lia_profiles') || '[]'); return Array.isArray(a) ? a.filter(x => x && /^p-[a-z0-9]+$/.test(x.id) && x.name) : []; } catch (e) { return []; } }
let cur = 'main';
// Тестовая версия сайта (/test/, ветка develop) всегда работает в тестовом профиле: репозиторий lia_fit-qa-data
// и свои ключи на устройстве — настоящий дневник она не читает и не меняет.
export const isTestBuild = document.documentElement.dataset.channel === 'test';
// D-01: в тестовой сборке общими остаются только язык и тема. Ключ GitHub, выбранный профиль и
// кэш — свои (с приставкой «t:»), данные — в отдельном репозитории lia_fit-qa-data: даже с ключом
// от настоящего дневника тестовая версия его не прочитает и не изменит (другой репозиторий и файл).
const SHARED = new Set(isTestBuild ? ['lia_lang', 'lia_theme'] : SHARED0);
if (isTestBuild) { GH.r = 'lia_fit-qa-data'; GH.test = true; }
{ const v = ls0('lia_profile'); cur = isTestBuild ? 'test' : v === 'test' || customProfiles().some(x => x.id === v) ? v : 'main'; }
// «Посмотреть на примере» (app/?demo): выдуманный дневник только в памяти вкладки — без ключа, анкеты и записи.
// Настоящие данные на устройстве не читаются и не меняются; общими остаются только язык и тема.
export const isDemo = new URLSearchParams(location.search).has('demo');
if (isDemo) {
  cur = 'demo';
  const mem = new Map([['lia_onb', 'later'], ['lia_disc', '1'], ['lia_name', 'Анна']]), own = k => k !== 'lia_lang' && k !== 'lia_theme';
  const isMem = function (k) { return this === localStorage && typeof k === 'string' && own(k); };
  S.getItem = function (k) { return isMem.call(this, k) ? (mem.has(k) ? mem.get(k) : null) : get0.call(this, k); };
  S.setItem = function (k, v) { return isMem.call(this, k) ? void mem.set(k, String(v)) : set0.call(this, k, v); };
  S.removeItem = function (k) { return isMem.call(this, k) ? void mem.delete(k) : del0.call(this, k); };
  GH.demo = demoData(pickLang(), new Date(Date.now() - 864e5));
  document.documentElement.classList.add('pdemo');
}
export const isTest = cur === 'test';
export const isMain = cur === 'main';
export const PROFILES = [['main', 'Мой дневник'], ['test', 'Тестовый профиль']];
export const profile = () => cur;

if (!isMain && !isDemo) {
  // The optional TEST build under the STABLE origin must not use its test profile.
  const sharedOriginTest = isTestBuild && document.documentElement.dataset.testStorage === 'isolated';
  const pre = isTest ? (sharedOriginTest ? 'tb:' : 't:') : cur + ':';
  GH.p = isTestBuild ? 'data.json' : isTest ? 'data-test.json' : `data-${cur}.json`;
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
  if (isTestBuild) return; // в тестовой версии профиль один — тестовый
  try { set0.call(localStorage, 'lia_profile', p); } catch (e) { /* приватный режим */ }
  if (isDemo) { location.href = location.pathname; return; }
  location.hash = '';
  location.reload();
}
