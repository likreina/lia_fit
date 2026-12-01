// Фото прогресса: хранятся только в этом браузере (IndexedDB) и никуда не отправляются.
const DB = 'lia_photos', STORE = 'photos';
export const POSES = [['front', 'Спереди'], ['side', 'Сбоку'], ['back', 'Сзади']];

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, {keyPath: 'id'});
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st);
    t.oncomplete = () => { db.close(); res(out && 'result' in out ? out.result : undefined); };
    t.onerror = () => { db.close(); rej(t.error); };
  });
}

// Уменьшаем до 1280 px по длинной стороне и сжимаем в JPEG — фото с телефона весят 3–8 МБ
async function shrink(file, max = 1280) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close && bmp.close();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  return {blob, w, h};
}

export async function addPhoto(file, date, pose) {
  const {blob, w, h} = await shrink(file);
  const p = {id: 'p-' + date + '-' + Date.now().toString(36), date, pose, blob, w, h};
  await tx('readwrite', st => st.put(p));
  return p;
}
export const listPhotos = () => tx('readonly', st => st.getAll()).then(L => (L || []).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)));
export const deletePhoto = id => tx('readwrite', st => st.delete(id));
export const supported = () => typeof indexedDB !== 'undefined' && typeof createImageBitmap === 'function';
