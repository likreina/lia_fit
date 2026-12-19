import {Q16_COMPONENT_ORDER} from './device-erase-journal.js';
import {planDeviceErase} from './device-erase-plan.js';
import {deviceStoreInventory} from './device-store-inventory.js';

const DIARY_DB = 'strebivo-diary';
const LIVE_DB = 'lia';
const SHARED = {
  [DIARY_DB]: {version: 1, stores: ['snapshots'], keyPath: null},
  [LIVE_DB]: {version: 1, stores: ['kv'], keyPath: null},
};
const mediaSchema = version => version === 1 ? {version, stores: ['photos'], keyPath: 'id'}
  : version === 2 ? {version, stores: ['photos', 'videos'], keyPath: 'id'} : null;
const sameNames = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const expect = value => { if (!value) throw new Error('device-erase-store-unverified'); };

// A readonly transaction may create neither a database nor a store. Abort even
// if a database vanished between databases() and open() rather than recreate it.
function openExisting(factory, name, version) {
  return new Promise((resolve, reject) => {
    let blocked = false;
    const request = factory.open(name);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => reject(new Error('device-erase-store-unverified'));
    request.onblocked = () => { blocked = true; reject(new Error('device-erase-store-unverified')); };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked || db.version !== version) {
        db.close();
        reject(new Error('device-erase-store-unverified'));
      } else resolve(db);
    };
  });
}

async function withStores(factory, name, schema, mode, action) {
  const db = await openExisting(factory, name, schema.version);
  try {
    expect(sameNames(db.objectStoreNames, schema.stores));
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(schema.stores, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error('device-erase-store-unverified'));
      try {
        const stores = new Map(schema.stores.map(store => [store, tx.objectStore(store)]));
        for (const store of stores.values()) {
          expect(store.keyPath === schema.keyPath && store.autoIncrement === false && store.indexNames.length === 0);
        }
        result = action(stores);
      } catch {
        tx.abort();
      }
    });
  } finally {
    db.close();
  }
}

function physicalLocalNames(storage) {
  const count = storage.length;
  expect(Number.isSafeInteger(count) && count >= 0);
  const names = Array.from({length: count}, (_, index) => storage.key(index));
  expect(names.every(key => typeof key === 'string') && names.length === new Set(names).size && count === storage.length);
  return names;
}

function targetsByGroup(result) {
  return Object.fromEntries(Q16_COMPONENT_ORDER.map(component => [component, result.plan[component].length]));
}

// Only the journal driver calls this adapter, under a live verified writer
// fence plus persistent selected-diary pause. A permit is opaque to storage;
// verification is mandatory, synchronous, scope-bound and repeated at each
// mutation. This module never requests a network operation or reads values.
export function createDeviceEraseBrowserStore({scope, storage, indexedDB, verifyPermit} = {}) {
  const selected = scope?.channel === 'stable' && scope.testStorage === undefined
    ? Object.freeze({channel: 'stable', profile: scope.profile}) : null;
  const inventory = deviceStoreInventory(selected);
  const physicalPrefix = selected?.profile === 'main' ? 'lia_' : selected?.profile === 'test'
    ? 't:lia_' : selected?.profile + ':lia_';
  const supported = inventory.supported && typeof indexedDB?.databases === 'function'
    && typeof storage?.key === 'function' && typeof storage?.removeItem === 'function'
    && typeof verifyPermit === 'function';
  const permitOk = (component, permit) => permit != null
    && verifyPermit({scope: selected, component, permit}) === true;
  let mutating = false;

  async function inventoryNow() {
    expect(supported);
    const local = physicalLocalNames(storage);
    const present = local.map(key => {
      // Unknown keys under the selected diary namespace could hold records
      // from a newer app. Never claim complete when we cannot classify them.
      if (key.startsWith(physicalPrefix)) expect(inventory.classifyLocalStorage(key) !== 'unknown');
      return ['local', key];
    });
    const dbList = await indexedDB.databases();
    expect(Array.isArray(dbList) && dbList.every(db => typeof db?.name === 'string'
      && Number.isSafeInteger(db.version) && db.version >= 1));
    const catalog = dbList.map(({name, version}) => [name, version]);
    expect(new Set(catalog.map(([name]) => name)).size === catalog.length);
    const schemas = new Map();
    for (const [name, version] of catalog) {
      const shared = Object.hasOwn(SHARED, name) ? SHARED[name] : null;
      const selectedMedia = inventory.classifyMediaStore(name, 'photos') === 'current-profile-data';
      if (!shared && !selectedMedia) continue;
      const schema = shared || mediaSchema(version);
      expect(schema?.version === version);
      schemas.set(name, schema);
      const requests = await withStores(indexedDB, name, schema, 'readonly', stores =>
        [...stores].map(([storeName, store]) => [storeName, selectedMedia ? store.count() : store.getAllKeys()]));
      for (const [storeName, request] of requests) {
        const result = request.result;
        if (selectedMedia) {
          expect(Number.isSafeInteger(result) && result >= 0);
          if (result) present.push(['media', name, storeName]);
        } else {
          expect(Array.isArray(result));
          for (const key of result) {
            expect(inventory.classifyIndexedDbKey(name, storeName, key) !== 'unknown');
            present.push(['record', name, storeName, key]);
          }
        }
      }
    }
    const plan = planDeviceErase(selected, present);
    expect(plan);
    const targets = new Set(Object.values(plan).flat().map(entry => JSON.stringify(entry)));
    const protectedNames = [
      ...catalog.map(entry => JSON.stringify(['database', ...entry])),
      ...present.map(entry => JSON.stringify(entry)).filter(name => !targets.has(name)),
    ];
    return {plan, schemas, protectedNames};
  }

  const inspect = async () => {
    if (mutating) return {ok: false};
    try { return {ok: true, remaining: targetsByGroup(await inventoryNow())}; }
    catch { return {ok: false}; }
  };

  async function mutateTargets(component, targets, schemas, checkPermit) {
    const byDatabase = new Map();
    const local = [];
    for (const entry of targets) {
      const [kind, name] = entry;
      if (kind === 'local') local.push(name);
      else {
        if (!byDatabase.has(name)) byDatabase.set(name, []);
        byDatabase.get(name).push(entry);
      }
    }
    const removeLocal = () => {
      for (const key of local) {
        checkPermit();
        storage.removeItem(key);
        expect(!physicalLocalNames(storage).includes(key));
      }
    };
    // Retire restore/queue references before their staged records. The outer
    // erase journal and persistent pause are outside this storage inventory.
    if (component === 'queue-and-recovery') {
      const keyOrder = ['lia_restore_tx', 'lia_pend', 'lia_restore_undo'];
      local.sort((a, b) => keyOrder.indexOf(a.split(':').at(-1)) - keyOrder.indexOf(b.split(':').at(-1)));
      removeLocal();
    }
    for (const [name, entries] of byDatabase) {
      const schema = schemas.get(name);
      expect(schema);
      await withStores(indexedDB, name, schema, 'readwrite', stores => {
        for (const [kind, , store, key] of entries) {
          checkPermit();
          if (kind === 'media') stores.get(store).clear();
          else stores.get(store).delete(key);
        }
      });
    }
    if (component !== 'queue-and-recovery') removeLocal();
  }

  async function eraseComponent({component, permit} = {}) {
    const index = Q16_COMPONENT_ORDER.indexOf(component);
    if (index === -1 || mutating || !supported) return {ok: false};
    mutating = true;
    const checkPermit = () => expect(permitOk(component, permit));
    try {
      checkPermit();
      const before = await inventoryNow();
      expect(Q16_COMPONENT_ORDER.slice(0, index).every(name => before.plan[name].length === 0));
      await mutateTargets(component, before.plan[component], before.schemas, checkPermit);
      const after = await inventoryNow();
      checkPermit();
      const protectedIntact = sameNames(before.protectedNames, after.protectedNames);
      const componentAbsent = Q16_COMPONENT_ORDER.slice(0, index + 1).every(name => after.plan[name].length === 0);
      const remainingUnchanged = Q16_COMPONENT_ORDER.slice(index + 1)
        .every(name => sameNames(before.plan[name].map(e => JSON.stringify(e)), after.plan[name].map(e => JSON.stringify(e))));
      return {ok: componentAbsent && protectedIntact && remainingUnchanged, componentAbsent, protectedIntact,
        remaining: targetsByGroup(after)};
    } catch {
      return {ok: false};
    } finally {
      mutating = false;
    }
  }

  return Object.freeze({inspect, eraseComponent});
}
