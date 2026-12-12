// Фото прогресса и видео техники: хранятся только в этом браузере (IndexedDB) и никуда не отправляются.
import {isTest, isMain, profile} from './profiles.js';
const DB = document.documentElement.dataset.channel === 'test' ? 'lia_photos_tbuild' : isTest ? 'lia_photos_test' : isMain ? 'lia_photos' : 'lia_photos_' + profile(), STORE = 'photos', VIDEOS = 'videos';
export const POSES = [['front', 'Спереди'], ['side', 'Сбоку'], ['back', 'Сзади']];

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => {
      for (const s of [STORE, VIDEOS]) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, {keyPath: 'id'});
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn, store = STORE) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode), st = t.objectStore(store), out = fn(st);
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

// Файл хранится байтами (ArrayBuffer) с типом, а не Blob: Safari в режиме «Частный доступ»
// не умеет класть Blob в IndexedDB, и сохранение молча не происходило. Старые записи с blob читаются как раньше.
const pack = async blob => ({buf: await blob.arrayBuffer(), type: blob.type || ''});
const unpack = r => r && !r.blob && r.buf ? {...r, blob: new Blob([r.buf], {type: r.type || ''})} : r;

export async function addPhoto(file, date, pose) {
  const {blob, w, h} = await shrink(file);
  const p = {id: 'p-' + date + '-' + Date.now().toString(36), date, pose, ...(await pack(blob)), w, h};
  await tx('readwrite', st => st.put(p));
  return unpack(p);
}
export const listPhotos = () => tx('readonly', st => st.getAll()).then(L => (L || []).map(unpack).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)));
export const deletePhoto = id => tx('readwrite', st => st.delete(id));
export const supported = () => typeof indexedDB !== 'undefined' && typeof createImageBitmap === 'function';

// Своё видео техники: одно на упражнение (ключ — название), без пересжатия
export const saveVideo = async (ex, file) => { const b = await pack(file); return tx('readwrite', st => st.put({id: ex, ...b, size: file.size, date: new Date().toISOString()}), VIDEOS); };
export const getVideo = ex => tx('readonly', st => st.get(ex), VIDEOS).then(unpack);
export const deleteVideo = ex => tx('readwrite', st => st.delete(ex), VIDEOS);
