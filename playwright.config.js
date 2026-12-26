import {defineConfig, devices} from '@playwright/test';

const port = 4173;
// Без входа приложение показывает только экран входа, поэтому тесты начинают с выдуманным сеансом.
// Сам экран входа проверяет account.spec.js с пустым хранилищем.
const session = JSON.stringify({access: 'e2e', refresh: 'e2e', until: 4102444800000, user: {id: 'e2e', email: 'owner@example.com'}});

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', {open: 'never'}]] : 'list',
  use: {
    baseURL: `http://localhost:${port}/`,
    // диагностика упавших тестов: трасса, снимок экрана и видео сохраняются только при падении
    // в CI трассу и видео пишем только на повторе упавшего теста: запись каждого теста заметно замедляет прогон
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    // оба адреса: два теста открывают сайт и по 127.0.0.1; тестовая сборка /test/ держит ключи с приставкой
    storageState: {cookies: [], origins: ['localhost', '127.0.0.1'].map(host => ({origin: `http://${host}:${port}`,
      localStorage: ['lia_account', 't:lia_account', 'tb:lia_account'].map(name => ({name, value: session}))}))},
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    // сервис-воркер мешает подмене GitHub API; офлайн-режим проверяется отдельным тестом
    serviceWorkers: 'block',
    // без анимаций и плавной прокрутки: в WebKit на маленьком экране нажатие во время прокрутки
    // попадало не туда (iPhone SE 320×568). Ветка с анимациями — отдельный тест в motion.spec.js
    reducedMotion: 'reduce',
  },
  projects: [
    {name: 'desktop', use: {...devices['Desktop Chrome']}},
    {name: 'mobile', use: {...devices['Pixel 7']}},
    // остальные браузеры и устройства — отдельный прогон «Браузеры» (PW_ALL=1)
    ...(process.env.PW_ALL ? [
      {name: 'firefox', use: {...devices['Desktop Firefox']}},
      {name: 'webkit', use: {...devices['Desktop Safari']}},
      {name: 'iphone-se', use: {...devices['iPhone SE']}},
      {name: 'iphone-15', use: {...devices['iPhone 15']}},
      {name: 'ipad', use: {...devices['iPad (gen 7)']}},
      {name: 'galaxy', use: {...devices['Galaxy S9+']}},
    ] : []),
  ],
  webServer: {
    // тестируем собранный сайт — ровно то, что публикуется
    // и тестовую версию в /test/ — как в деплое
    command: `node scripts/build.js && UX_PREVIEW=1 CHANNEL=test OUT=dist/test node scripts/build.js && node scripts/serve.js dist`,
    env: {PORT: String(port)},
    url: `http://localhost:${port}/`,
    reuseExistingServer: false,
  },
});
