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
  // Даты, действия и отчёт «Журнала» открываются по «⋯»; сценарии про них начинают с открытыми инструментами.
  // Закрытое состояние по умолчанию проверяет journal-tools.spec.js.
  journalTools: [async ({page}, use) => {
    await page.addInitScript(() => { // тестовая сборка /test/ хранит ключи с приставкой t:
      try { const key = (location.pathname.startsWith('/test/') ? 't:' : '') + 'lia_jtools'; if (localStorage.getItem(key) === null) localStorage.setItem(key, '1'); } catch (e) { /* хранилище недоступно */ } });
    await use();
  }, {auto: true}],
  // «План и факт» в «Программах» свёрнут; сценарии про вкладки программы начинают с открытой строки.
  // Закрытое состояние по умолчанию проверяет layout-system.spec.js.
  programMore: [async ({page}, use) => {
    await page.addInitScript(() => {
      try { const key = (location.pathname.startsWith('/test/') ? 't:' : '') + 'lia_pgmore'; if (localStorage.getItem(key) === null) localStorage.setItem(key, '1'); } catch (e) { /* хранилище недоступно */ } });
    await use();
  }, {auto: true}],
  // ошибки JS на странице валят тест
  errors: async ({page}, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await use(errors);
    expect(errors, 'ошибки JavaScript на странице').toEqual([]);
  },
  // при падении — коротко, что было на экране: отчёты с артефактами доступны не всегда, а лог прогона — всегда
  diag: [async ({page}, use, info) => {
    await use();
    if (info.status === info.expectedStatus || page.isClosed()) return;
    const s = await page.evaluate(() => {
      const vis = el => el && el.getClientRects().length > 0;
      const a = document.activeElement, top = [...document.querySelectorAll('.ov.on')].pop();
      const panel = top || [...document.querySelectorAll('[id^="tab-"]')].find(vis) || document.body;
      return {hash: location.hash, w: innerWidth, h: innerHeight, scrollY: Math.round(scrollY),
        active: a ? a.tagName + (a.id ? '#' + a.id : '') : '', overlay: top?.id || '',
        text: panel.innerText.replace(/\s+/g, ' ').slice(0, 1200)};
    }).catch(e => ({error: String(e)}));
    console.log(`[diag] ${info.title} (${info.project.name}):`, JSON.stringify(s));
  }, {auto: true}],
});

export {expect};

export const withToken = (page, token = 'test-token') =>
  page.addInitScript(t => localStorage.setItem('lia_tok', t), token);

// «Сегодня» — быстрое действие в карточке дня; Журнал и мобильные замеры — кнопка раздела.
export const addBtn = page => page.locator('#add:visible, #bento [data-qa="w"]:visible').first();

// Подразделы «Прогресса» видны сразу (кнопками по макету): помощник только дожидается их.
export async function revealProgressSubnav(page) {
  await expect(page.locator('#subw')).toBeVisible();
}

// «Силовые»: список короткий, остальные упражнения открывает «Другие упражнения · N ›».
export async function openStrengthList(page) {
  await page.locator('#list .ex').first().waitFor();
  const more = page.locator('#list [data-others]');
  if (await more.isVisible()) await more.click();
}
export async function openProfile(page) {
  const panel = page.locator('#tab-profile');
  if (!(await panel.isVisible())) {
    const profileTab = page.locator('#subw a[href="#profile"]');
    if (!(await profileTab.isVisible())) await page.locator('a[data-grp=profile]:visible').click();
    if (!(await panel.isVisible())) await profileTab.click();
  }
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/#profile(?:\?|$)/);
}

export async function openProfileSwitcher(page) {
  await openProfile(page);
  const button = page.locator('#profileTools #pfbtn');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#pfp')).toBeVisible();
}

export async function openProfileActions(page) {
  await openProfile(page);
  const button = page.locator('#profileTools #mnb');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#profileTools #mnp')).toBeVisible();
}

// Архивная шапка журнала оставляет одну основную кнопку; старт — в меню.
export async function startJournalWorkout(page) {
  const start = page.locator('#jlive');
  const free = async () => { if (await page.locator('#bypr_free').isVisible()) await page.locator('#bypr_free').click(); }; // в режиме «по программе» сначала окно выбора дня
  if (!(await start.isVisible())) {
    const menu = page.locator('#tab-journal .jhead .xmore summary');
    if (!(await menu.isVisible())) await page.locator('#journalMore').click(); // действия журнала спрятаны за «⋯» в шапке
    await menu.click();
  }
  await expect(start).toBeVisible();
  await start.click();
  await free();
}

// Команды карточки на компьютере — в её шапке; на телефоне прежние кнопки.
export async function workoutAction(page, selector) {
  const visible = page.locator('#workoutDetailBody').locator(selector);
  if (await visible.isVisible()) return visible;
  const trigger = page.locator('#routeMore');
  if (await page.locator('#routeMenu').locator(selector).count() && await trigger.isVisible()) {
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
    return page.locator('#routeMenu').locator(selector);
  }
  const detail = page.locator('#workoutDetailBody'), action = detail.locator(selector);
  if (!(await action.isVisible())) await detail.locator('.xmore summary').click();
  return action;
}

// Виды спорта журнала: на телефоне и планшете — чипы, на компьютере — список выбора.
export async function pickJournalSport(page, sport) {
  const chip = page.locator(`#jsp [data-jsp="${sport}"]`);
  if (await chip.isVisible()) await chip.click();
  else await page.locator('#jsport').selectOption(sport);
}

// Период «Общего»: на компьютере это сегменты в заголовке, на узких экранах — список.
export async function choosePeriod(page, value) {
  await page.locator('#overview-period').waitFor({state: 'attached'});
  const segment = page.locator(`.pvo-seg [data-per="${value}"]`);
  if (await segment.isVisible()) { await segment.click(); return segment; }
  const select = page.locator('#overview-period');
  await select.selectOption(String(value));
  return select;
}

// Период роста в «Силовых»: чипы, а на телефоне — список.
export async function chooseGrowth(page, value) {
  await page.locator('#gpsel').waitFor({state: 'attached'});
  const chip = page.locator(`#gper [data-gp="${value}"]`);
  if (await chip.isVisible()) { await chip.click(); return chip; }
  const select = page.locator('#gpsel');
  await select.focus();
  await select.selectOption(value);
  return select;
}

// Период «Мышц»: на телефоне это список, на широких экранах — сегменты.
export async function chooseMuscles(page, value) {
  await page.locator('#mlist .mrow').first().waitFor({state: 'attached'});
  const button = page.locator(`#mper [data-per="${value}"]`);
  if (await button.isVisible()) return button.click();
  await page.locator('#mpsel').selectOption(value);
}

// Строка замера на телефоне: «Изменить» и «Удалить» открываются кнопкой с тремя точками.
export async function revealRecord(page, button) {
  await button.waitFor({state: 'attached'});
  const all = page.locator('#ball');
  if (await all.isVisible() && !(await button.isVisible())) await all.click();
  if (!(await button.isVisible())) await button.locator('xpath=ancestor::tr').locator('[data-bopen]').click();
}

// Период «Веса и замеров»: на телефоне это список, на широких экранах — сегменты.
export async function chooseBodyPeriod(page, value) {
  const button = page.locator(`#bper [data-bp="${value}"]`);
  await button.waitFor({state: 'attached'});
  if (await button.isVisible()) return button.click();
  await page.locator('#bpsel').selectOption(value);
}
