// Общие фикстуры e2e: сайт никогда не ходит в настоящий GitHub —
// Contents API подменяется in-memory «репозиторием».
import {test as base, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

export const DATA = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
const enc = obj => Buffer.from(JSON.stringify(obj)).toString('base64');

export const test = base.extend({
  // repo.data = содержимое data.json (null → файла нет), repo.puts = все записи сайта
  repo: async ({page}, use) => {
    // tests/fixtures/diary.json — выдуманный дневник: анкету, еду и воду для тестов
    // они всегда одинаковые — анкета не заполнена, еда и вода не ведутся
    const repo = {data: {...structuredClone(DATA), profile: {wgoal: 3, pseed: 2}, food: [], water: {}}, sha: 'sha-1', puts: [], status: null};
    // анкету первого входа проверяет отдельный тест — в остальных она не всплывает
    await page.addInitScript(() => { if (!sessionStorage.getItem('onb_test')) localStorage.setItem('lia_onb', 'later'); });
    await page.route('https://fonts.googleapis.com/**', r => r.abort());
    await page.route('https://fonts.gstatic.com/**', r => r.abort());
    await page.route('https://api.github.com/**', async route => {
      const req = route.request();
      if (repo.status) return route.fulfill({status: repo.status, json: {message: 'mock'}});
      if (req.method() === 'GET') {
        if (!repo.data) return route.fulfill({status: 404, json: {message: 'Not Found'}});
        return route.fulfill({json: {content: enc(repo.data), sha: repo.sha}});
      }
      if (req.method() === 'PUT') {
        const body = req.postDataJSON();
        repo.puts.push({...body, auth: req.headers().authorization});
        repo.data = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'));
        repo.sha = 'sha-' + (repo.puts.length + 1);
        return route.fulfill({status: 200, json: {content: {sha: repo.sha}}});
      }
      return route.fulfill({status: 405, json: {}});
    });
    await use(repo);
  },
  // ошибки JS на странице валят тест
  errors: async ({page}, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await use(errors);
    expect(errors, 'ошибки JavaScript на странице').toEqual([]);
  },
});

export {expect};

export const withToken = (page, token = 'test-token') =>
  page.addInitScript(t => localStorage.setItem('lia_tok', t), token);

// Кнопка «записать тренировку»: на телефоне на «Сегодня» плавающей «+» нет (V-02) — там своя кнопка
// «Записать прошлую тренировку»; на других экранах и на компьютере — #add.
export const addBtn = page => page.locator('#add:visible, #bento [data-qa="w"]:visible').first();
