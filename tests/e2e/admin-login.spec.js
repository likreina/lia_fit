import {test, expect} from '@playwright/test';

// Вход в админку: проверка от ботов (Turnstile) и ответы Supabase Auth подменены, в сеть не ходим.
const widget = mode => `window.turnstile = {
  render(sel, o) {
    setTimeout(() => { ${mode === 'fail' ? "o['error-callback']('110200')" : "o.callback('tok-1')"}; window.__answered = true; });
    return 'w1';
  },
  reset() { window.__resets = (window.__resets || 0) + 1; },
};`;

async function open(page, mode, reply) {
  const bodies = [];
  await page.route('https://challenges.cloudflare.com/**', r => r.fulfill({contentType: 'text/javascript', body: widget(mode)}));
  await page.route('**/auth/v1/token**', r => {
    bodies.push(r.request().postDataJSON());
    return r.fulfill({status: 400, json: reply});
  });
  await page.goto('/admin/');
  await expect(page.locator('#login')).toBeVisible();
  await page.waitForFunction(() => window.__answered === true);
  await page.fill('#email', 'owner@example.com');
  await page.fill('#password', 'not-a-real-password');
  return bodies;
}

// посетитель без сеанса: сеанс из общей настройки здесь не нужен
test.use({storageState: {cookies: [], origins: []}});

test('виджет не загрузился на этом адресе — вход не заблокирован, ответа капчи нет', async ({page}) => {
  const bodies = await open(page, 'fail', {error_code: 'invalid_credentials', msg: 'Invalid login credentials'});
  await expect(page.locator('#loginMsg')).toContainText('Проверка от ботов не загрузилась');
  await page.click('#enter');
  await expect(page.locator('#loginMsg')).toHaveText('Неверная почта или пароль.');
  expect(bodies).toHaveLength(1);
  expect(bodies[0].gotrue_meta_security).toBeUndefined();
});

test('ответ проверки уходит в Supabase; отказ капчи объяснён, виджет сброшен', async ({page}) => {
  const bodies = await open(page, 'ok', {error_code: 'captcha_failed', msg: 'captcha protection: request disallowed'});
  await page.click('#enter');
  await expect(page.locator('#loginMsg')).toContainText('Проверка от ботов не прошла');
  expect(bodies[0].gotrue_meta_security).toEqual({captcha_token: 'tok-1'});
  expect(await page.evaluate(() => window.__resets)).toBe(1);
});

test('до входа нет кнопки «Выйти» и ошибок в консоли, у страницы свой значок', async ({page}) => {
  const errors = [];
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(e.message));
  await open(page, 'ok', {});
  await expect(page.locator('#out')).toBeHidden();
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', /icons\/icon\.svg/);
  expect(errors).toEqual([]);
});
