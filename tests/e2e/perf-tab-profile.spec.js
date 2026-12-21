// Аудит D46 / реестр A17: замер перехода на «Журнал» и «Питание» и профиль процессора.
// Ничего не проверяет по порогам: печатает в лог медиану, p95 и функции с наибольшим собственным временем,
// чтобы причина медленного перехода была подтверждена замером, а не догадкой.
import {test, expect, withToken} from './fixtures.js';
import {syntheticDiary} from '../fixtures/a1/synthetic.js';

const RUNS = 30;
const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(1); };

test('A17 · профиль переходов на журнал и питание', async ({page, repo}, info) => {
  test.skip(info.project.name !== 'desktop', 'CDP-профиль снимается в одном Chromium');
  test.slow();
  const workouts = syntheticDiary(230);
  const days = [...new Set(workouts.map(w => w.date))].slice(-60);
  const food = days.flatMap((date, i) => [
    {id: `pf-${i}-1`, date, meal: 'breakfast', g: 150, k100: 120, p100: 8, f100: 4, c100: 14, name: 'Каша'},
    {id: `pf-${i}-2`, date, meal: 'lunch', g: 250, k100: 160, p100: 12, f100: 6, c100: 15, name: 'Суп'},
  ]);
  Object.assign(repo.data, {workouts, food, profile: {wgoal: 3, pseed: 2, sex: 'f', kg: 60, cm: 168, age: 35, goal: 'keep'}});
  await withToken(page);
  await page.goto('/app/#progress');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'ok');

  const go = (hash, ready) => page.evaluate(async ([hash, ready]) => {
    const start = performance.now();
    location.hash = hash;
    await new Promise(done => {
      const tick = () => {
        const el = document.querySelector(ready);
        if (el && el.getClientRects().length) requestAnimationFrame(() => done());
        else requestAnimationFrame(tick);
      };
      tick();
    });
    return performance.now() - start;
  }, [hash, ready]);
  const targets = {journal: ['#journal', '#tab-journal:not([hidden]) #wk [data-card]'], food: ['#food', '#tab-food:not([hidden]) #fsum']};
  for (let i = 0; i < 3; i++) for (const [h, r] of Object.values(targets)) { await go(h, r); await go('#progress', '#tab-progress:not([hidden])'); }

  const cdp = await page.context().newCDPSession(page);
  const report = {};
  for (const [name, [hash, ready]] of Object.entries(targets)) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', {interval: 100});
    await cdp.send('Profiler.start');
    const samples = [];
    for (let i = 0; i < RUNS; i++) {
      samples.push(await go(hash, ready));
      await go('#progress', '#tab-progress:not([hidden])');
    }
    const {profile} = await cdp.send('Profiler.stop');
    const tick = (profile.endTime - profile.startTime) / 1000 / Math.max(1, profile.samples.length);
    const self = new Map();
    for (const node of profile.nodes) {
      const f = node.callFrame;
      if (!f.url || !/\/assets\//.test(f.url)) continue;
      const key = `${f.functionName || '(anonymous)'} ${f.url.replace(/^.*\/assets\//, '')}:${f.lineNumber + 1}`;
      self.set(key, (self.get(key) || 0) + node.hitCount * tick);
    }
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, ms]) => `${(ms / RUNS).toFixed(2)} мс/переход · ${k}`);
    report[name] = {median: quantile(samples, 0.5), p95: quantile(samples, 0.95), runs: RUNS, top};
  }
  console.log('[perf] ' + JSON.stringify(report, null, 1));
  await info.attach('perf-tab-profile.json', {body: JSON.stringify(report, null, 1), contentType: 'application/json'});
  expect(Object.keys(report)).toEqual(['journal', 'food']);
});
