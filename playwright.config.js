import {defineConfig, devices} from '@playwright/test';

const port = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', {open: 'never'}]] : 'list',
  use: {
    baseURL: `http://localhost:${port}/`,
    trace: 'off',
    locale: 'ru-RU',
    timezoneId: 'Europe/Moscow',
    // сервис-воркер мешает подмене GitHub API; офлайн-режим проверяется отдельным тестом
    serviceWorkers: 'block',
  },
  projects: [
    {name: 'desktop', use: {...devices['Desktop Chrome']}},
    {name: 'mobile', use: {...devices['Pixel 7']}},
  ],
  webServer: {
    // тестируем собранный сайт — ровно то, что публикуется
    command: `node scripts/build.js && node scripts/serve.js dist`,
    env: {PORT: String(port)},
    url: `http://localhost:${port}/`,
    reuseExistingServer: false,
  },
});
