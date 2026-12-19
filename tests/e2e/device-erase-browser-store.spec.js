import {readFile} from 'node:fs/promises';
import {test, expect} from '@playwright/test';

const modules = ['device-erase-browser-store', 'device-erase-plan', 'device-erase-journal', 'device-store-inventory'];
// Isolated synthetic origin in each browser context. The app is not booted.
async function mount(page) {
  const origin = 'https://q16-browser-store.test';
  await page.route('**/*', async route => {
    const path = new URL(route.request().url());
    if (path.origin !== origin) return route.abort();
    const code = modules.find(name => path.pathname === '/' + name + '.js');
    if (code) return route.fulfill({contentType: 'text/javascript',
      body: await readFile(new URL('../../assets/js/' + code + '.js', import.meta.url), 'utf8')});
    return route.fulfill({contentType: 'text/html', body: '<!doctype html><html lang="ru"><title>Q16 synthetic</title>'});
  });
  await page.goto(origin);
}

test('selected diary browser-store erases exact records in order and keeps siblings byte-for-byte', async ({page}) => {
  await mount(page);
  const result = await page.evaluate(async () => {
    const {createDeviceEraseBrowserStore} = await import('/device-erase-browser-store.js');
    const groups = ['snapshots', 'live-drafts', 'media', 'profile-state', 'queue-and-recovery'];
    const profile = 'p-synthetic', name = 'lia_fit-data/data-p-synthetic.json';
    const permit = {test: 'synthetic only'};
    let active = null;
    const verifyPermit = state => state.permit === permit && state.scope.profile === profile && state.component === active;
    const adapter = createDeviceEraseBrowserStore({
      scope: {channel: 'stable', profile}, storage: localStorage, indexedDB, verifyPermit,
    });
    if (typeof indexedDB.databases !== 'function') return {unavailable: await adapter.inspect()};
    const stage = 'pending:' + name + ':r00000000-0000-0000-0000-000000000001';
    const sibling = 'lia_fit-data/data.json';
    function open(dbName, version, schema) {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(dbName, version);
        req.onupgradeneeded = () => Object.entries(schema).forEach(([key, options]) => req.result.createObjectStore(key, options));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    const dbs = {
      snapshots: await open('strebivo-diary', 1, {snapshots: {}}),
      drafts: await open('lia', 1, {kv: {}}),
      media: await open('lia_photos_p-synthetic', 2, {photos: {keyPath: 'id'}, videos: {keyPath: 'id'}}),
      siblingMedia: await open('lia_photos', 2, {photos: {keyPath: 'id'}, videos: {keyPath: 'id'}}),
    };
    const write = (db, storeName, values) => new Promise((resolve, reject) => {
      const t = db.transaction(storeName, 'readwrite'), store = t.objectStore(storeName);
      for (const args of values) store.put(...args);
      t.oncomplete = resolve;
      t.onabort = () => reject(t.error);
    });
    const read = (db, storeName, key) => new Promise((resolve, reject) => {
      const req = db.transaction(storeName).objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    const siblingData = {text: 'do not change', n: 10};
    await write(dbs.snapshots, 'snapshots', [[{}, name], [{}, stage], [{}, 'restore-undo:' + name], [siblingData, sibling]]);
    await write(dbs.drafts, 'kv', [[{}, 'live:' + profile], [siblingData, 'live:main']]);
    await write(dbs.media, 'photos', [[{id: 'same-id', owner: 'selected'}]]);
    await write(dbs.media, 'videos', [[{id: 'same-id', owner: 'selected'}]]);
    await write(dbs.siblingMedia, 'photos', [[{id: 'same-id', owner: 'keep'}]]);
    const initial = {'p-synthetic:lia_name': 'selected', 'p-synthetic:lia_pend': 'queue', 'p-synthetic:lia_draft': 'draft',
      lia_fit_v1: 'other profile', lia_tok: 'shared synthetic token', 'p-synthetic:lia_other-site': 'unknown setting'};
    for (const [key, value] of Object.entries(initial)) localStorage.setItem(key, value);
    const unknown = await adapter.inspect();
    active = 'snapshots';
    const unknownMutation = await adapter.eraseComponent({component: active, permit});
    const unknownDidNotDelete = await read(dbs.snapshots, 'snapshots', name);
    localStorage.removeItem('p-synthetic:lia_other-site');
    const inspected = await adapter.inspect();
    const wrongPermit = await adapter.eraseComponent({component: 'snapshots', permit: {}});
    active = 'queue-and-recovery';
    const prematureQueue = await adapter.eraseComponent({component: active, permit});
    const outcomes = [];
    for (const component of groups) {
      active = component;
      outcomes.push(await adapter.eraseComponent({component, permit}));
    }
    const absent = await Promise.all([
      read(dbs.snapshots, 'snapshots', name), read(dbs.snapshots, 'snapshots', stage),
      read(dbs.snapshots, 'snapshots', 'restore-undo:' + name), read(dbs.drafts, 'kv', 'live:' + profile),
      read(dbs.media, 'photos', 'same-id'), read(dbs.media, 'videos', 'same-id'),
    ]);
    const preserved = await Promise.all([
      read(dbs.snapshots, 'snapshots', sibling), read(dbs.drafts, 'kv', 'live:main'), read(dbs.siblingMedia, 'photos', 'same-id'),
    ]);
    for (const db of Object.values(dbs)) db.close();
    return {unknown, unknownMutation, unknownDidNotDelete, inspected, wrongPermit, prematureQueue, outcomes, absent, preserved,
      local: Object.fromEntries(Object.entries(localStorage)), databases: (await indexedDB.databases()).length};
  });
  if (result.unavailable) {
    expect(result.unavailable).toEqual({ok: false});
    return;
  }
  expect(result.unknown).toEqual({ok: false});
  expect(result.unknownMutation).toEqual({ok: false});
  expect(result.unknownDidNotDelete).toEqual({});
  expect(result.wrongPermit).toEqual({ok: false});
  expect(result.prematureQueue).toEqual({ok: false});
  expect(result.inspected.remaining).toEqual({snapshots: 1, 'live-drafts': 2, media: 2, 'profile-state': 1, 'queue-and-recovery': 3});
  expect(result.outcomes.map(x => x.ok)).toEqual([true, true, true, true, true]);
  expect(result.absent).toEqual([null, null, null, null, null, null]);
  expect(result.preserved).toEqual([{text: 'do not change', n: 10}, {text: 'do not change', n: 10}, {id: 'same-id', owner: 'keep'}]);
  expect(result.local).toEqual({lia_fit_v1: 'other profile', lia_tok: 'shared synthetic token'});
  expect(result.databases).toBe(4);
});

test('ambiguous TEST, changed schema and unverified local deletion fail without reporting success', async ({page}) => {
  await mount(page);
  const result = await page.evaluate(async () => {
    const {createDeviceEraseBrowserStore} = await import('/device-erase-browser-store.js');
    const base = {scope: {channel: 'stable', profile: 'main'}, storage: localStorage, indexedDB, verifyPermit: () => true};
    const blocked = createDeviceEraseBrowserStore({...base, scope: {channel:'test', profile:'test', testStorage:'isolated'}});
    const ambiguous = await blocked.eraseComponent({component: 'profile-state', permit: 'synthetic'});
    if (typeof indexedDB.databases !== 'function') return {ambiguous, unavailable: await createDeviceEraseBrowserStore(base).inspect()};
    const noopStorage = {get length() { return localStorage.length; }, key: index => localStorage.key(index), removeItem: () => {}};
    localStorage.setItem('lia_name', 'keep on failure');
    const noop = createDeviceEraseBrowserStore({...base, storage: noopStorage});
    const failedReadback = await noop.eraseComponent({component: 'profile-state', permit: 'synthetic'});
    const emptyDbs = await indexedDB.databases();
    await new Promise((resolve, reject) => {
      const r = indexedDB.open('lia', 2);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { r.result.close(); resolve(); };
      r.onerror = () => reject(r.error);
    });
    const badSchema = await createDeviceEraseBrowserStore(base).eraseComponent({component: 'profile-state', permit: 'synthetic'});
    return {ambiguous, failedReadback, emptyDbs, badSchema, name: localStorage.getItem('lia_name')};
  });
  expect(result.ambiguous).toEqual({ok: false});
  if (result.unavailable) {
    expect(result.unavailable).toEqual({ok: false});
    return;
  }
  expect(result.failedReadback).toEqual({ok: false});
  expect(result.badSchema).toEqual({ok: false});
  expect(result.emptyDbs).toEqual([]);
  expect(result.name).toBe('keep on failure');
});

test('permit lost between media operations aborts the selected-store transaction', async ({page}) => {
  await mount(page);
  const result = await page.evaluate(async () => {
    const {createDeviceEraseBrowserStore} = await import('/device-erase-browser-store.js');
    let checks = 0;
    const adapter = createDeviceEraseBrowserStore({
      scope: {channel:'stable', profile:'main'}, storage: localStorage, indexedDB,
      verifyPermit: ({component}) => component === 'media' && ++checks <= 2,
    });
    if (typeof indexedDB.databases !== 'function') return {unavailable: await adapter.inspect()};
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('lia_photos', 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('photos', {keyPath: 'id'});
        r.result.createObjectStore('videos', {keyPath: 'id'});
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const write = db.transaction(['photos', 'videos'], 'readwrite');
    await new Promise((resolve, reject) => {
      write.onabort = () => reject(write.error);
      write.oncomplete = resolve;
      write.objectStore('photos').put({id:'p', value:'saved photo'});
      write.objectStore('videos').put({id:'v', value:'saved video'});
    });
    const outcome = await adapter.eraseComponent({component:'media', permit:'synthetic'});
    const after = await adapter.inspect();
    db.close();
    return {checks, outcome, media: after.remaining?.media};
  });
  if (result.unavailable) {
    expect(result.unavailable).toEqual({ok: false});
    return;
  }
  expect(result).toEqual({checks:3, outcome:{ok:false}, media:2});
});
