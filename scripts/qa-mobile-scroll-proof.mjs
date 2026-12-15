/**
 * Viewport evidence only, not screenshot baselines or a replacement for visual CI.
 * node scripts/qa-mobile-scroll-proof.mjs <new output directory> [chromium executable]
 * QA_SCROLL_PORT=4286 by default. Run from the project root after npm ci.
 */
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from '@playwright/test';

const [destination, executablePath] = process.argv.slice(2);
assert(destination, 'Usage: node scripts/qa-mobile-scroll-proof.mjs <new output directory> [chromium executable]');
const out = resolve(destination);
const port = Number(process.env.QA_SCROLL_PORT || 4286);
assert(Number.isInteger(port) && port >= 1025 && port <= 65535, 'Invalid QA_SCROLL_PORT');
const base = `http://localhost:${port}`;
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'}).trim();
const sha = git('rev-parse', 'HEAD');
const trackedChanges = git('status', '--porcelain', '--untracked-files=no');
assert(!trackedChanges, 'Run on a committed source tree to pin the exact SHA');
await mkdir(out);
const dist = await mkdtemp(join(tmpdir(), 'strebivo-scroll-proof-'));
const rows = [], failures = [];
let server, browser;

const sizes = [[320, 568], [390, 844]];
const sections = [
  {id: 'today', hash: 'progress', ready: '#bento .today-week-link', last: '#bento .today-week-link'},
  {id: 'journal', hash: 'journal', ready: '#wk [data-card]', last: '#jall'},
  {id: 'food', hash: 'food', ready: '#fmeals', last: '#fperb [data-fp="30"]'},
];
const layers = [['top', 0], ['middle', 0.5], ['bottom', 1]];
const hashFile = async path => createHash('sha256').update(await readFile(path)).digest('hex');

const move = (container, fraction) => container.evaluate((el, f) => {
  const range = Math.max(0, el.scrollHeight - el.clientHeight);
  el.scrollTo({top: Math.round(range * f), behavior: 'instant'});
  return {client: el.clientHeight, height: el.scrollHeight, range, top: el.scrollTop, windowY: scrollY};
}, fraction);

async function capture(page, name) {
  const path = join(out, name);
  await page.screenshot({path, scale: 'css', fullPage: false});
  return {file: name, sha256: await hashFile(path)};
}

function measure(locator) {
  return locator.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const scrollRect = document.getElementById('appView').getBoundingClientRect();
    const dock = document.querySelector('#dock');
    const dockTop = dock && dock.getClientRects().length ? dock.getBoundingClientRect().top : innerHeight;
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    const clip = {
      top: Math.max(0, scrollRect.top),
      bottom: Math.min(innerHeight, scrollRect.bottom, dockTop),
      left: Math.max(0, scrollRect.left),
      right: Math.min(innerWidth, scrollRect.right),
    };
    return {
      text: (el.getAttribute('aria-label') || el.textContent).trim(),
      rect: {x: rect.x, y: rect.y, width: rect.width, height: rect.height},
      clip,
      fullyInViewport: rect.height > 0 && rect.top >= clip.top - 1 &&
        rect.bottom <= clip.bottom + 1 && rect.left >= clip.left - 1 && rect.right <= clip.right + 1,
      centerReachable: hit === el || Boolean(hit && el.contains(hit)),
      hit: hit && (hit.id || hit.localName),
    };
  });
}

async function reachable(locator) {
  await locator.waitFor({state: 'visible'});
  await locator.scrollIntoViewIfNeeded();
  const metrics = await measure(locator);
  assert(metrics.fullyInViewport && metrics.centerReachable, `Last action blocked: ${JSON.stringify(metrics)}`);
  await locator.click({trial: true});
  return metrics;
}

async function runCase(section, width, height, theme) {
  const name = `${section.id}-${width}-${theme}`;
  const context = await browser.newContext({
    viewport: {width, height}, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: 'ru-RU', timezoneId: 'Europe/Moscow', colorScheme: theme, serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  const externalWrites = [];
  await context.route('**/*', route => {
    const request = route.request();
    if (new URL(request.url()).origin === base) return route.continue();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) externalWrites.push(request.method());
    return route.abort(); // no external network or repository writes
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8500);
  const result = {section: section.id, width, height, theme, frames: []};
  try {
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00+03:00'));
    await page.goto(`${base}/app/?demo#${section.hash}`);
    await page.locator('.demobar').filter({hasText: 'Пример дневника'}).waitFor();
    await page.locator('#splash').waitFor({state: 'detached'});
    await page.locator(section.ready).first().waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const scroll = page.locator('#appView');
    for (const [label, fraction] of layers) {
      const metrics = await move(scroll, fraction);
      assert(metrics.range > 0, 'No measurable internal vertical scrolling');
      assert(Math.abs(metrics.top - Math.round(metrics.range * fraction)) <= 2, `Could not scroll to ${label}`);
      assert(metrics.windowY === 0, 'Document scrolled instead of #appView');
      result.frames.push({label, metrics, ...await capture(page, `${name}-${label}.png`)});
    }
    const last = page.locator(section.last);
    result.last = await reachable(last);
    await last.click();
    if (section.id === 'today') {
      await page.waitForURL(/#sports(?:\?|$)/);
      await page.locator('#tab-sports').waitFor();
    } else if (section.id === 'journal') {
      const entry = page.locator('#wk [data-card]').last();
      assert((await page.locator('#wk [data-card]').count()) > 9, 'Show all did not reveal more than initial nine');
      result.expandedLast = await reachable(entry);
      result.expandedFrame = await capture(page, `${name}-expanded-last.png`);
      await entry.click();
      await page.waitForURL(/#journal\?.*workout=/);
      await page.locator('#workoutDetailBody article').waitFor();
    } else {
      assert.equal(await last.getAttribute('aria-pressed'), 'true', '30-day period was not selected');
    }
    result.finalHash = new URL(page.url()).hash;
    result.pass = true;
  } catch (err) {
    result.pass = false;
    result.error = err.message.split('\n')[0];
    result.failureFrame = await capture(page, `${name}-failure.png`).catch(() => null);
  } finally {
    if (externalWrites.length) {
      result.pass = false; result.error = `Unexpected attempted external writes: ${externalWrites.join(', ')}`;
    }
    rows.push(result);
    await context.close();
  }
}

try {
  const env = {...process.env, CHANNEL: 'test', UX_PREVIEW: '1', OUT: dist, PORT: String(port)};
  execFileSync(process.execPath, ['scripts/build.js'], {env, stdio: 'inherit'});
  server = spawn(process.execPath, ['scripts/serve.js', dist], {env, stdio: ['ignore', 'inherit', 'inherit']});
  let version;
  for (let n = 0; n < 75; n++) {
    if (server.exitCode !== null) throw new Error(`Test server exited with ${server.exitCode}`);
    try {
      const res = await fetch(base + '/version.json');
      if (res.ok) { version = await res.json(); break; }
    } catch { /* wait for local server */ }
    await new Promise(done => setTimeout(done, 100));
  }
  assert(version && version.channel === 'test' && version.commit === sha.slice(0, 7), 'Local build did not match the exact source SHA and TEST channel');
  browser = await chromium.launch(executablePath ? {executablePath} : {});
  for (const [width, height] of sizes) for (const theme of ['light', 'dark'])
    for (const section of sections) await runCase(section, width, height, theme);
  failures.push(...rows.filter(row => !row.pass));
  await writeFile(join(out, 'results.json'), JSON.stringify({
    sha, version, chromium: browser.version(), timezone: 'Europe/Moscow', data: 'synthetic built-in demo only',
    limitations: 'Viewport emulation, no reference baseline comparison or physical-device coverage.',
    passed: rows.length - failures.length, failed: failures.length, rows,
  }, null, 2) + '\n');
  console.log(`Mobile scroll proof: ${rows.length - failures.length}/${rows.length} PASS, artifacts in ${out}`);
  if (failures.length) process.exitCode = 1;
} finally {
  await browser?.close();
  server?.kill();
  await rm(dist, {recursive: true, force: true});
}
