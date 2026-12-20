import {OCR_ASSETS} from './ocr-assets.js';

const directory = new URL('../vendor/ocr/', import.meta.url);
const scope = new URL('../../../', directory).href;
// Both values are replaced by the published build, not the app's release version.
export const ocrPackageBytes = Number('__STREBIVO_OCR_BYTES__') || 0;
const revision = '__STREBIVO_OCR_VERSION__';
const prefix = 'strebivo-ocr:' + scope + ':';
const name = prefix + revision;
export const ocrDir = directory.href.replace(/\/$/, '');
export const ocrScriptUrl = new URL('tesseract.min.js?v=' + revision, directory).href;
const urls = OCR_ASSETS.map(file => file === 'tesseract.min.js' ? ocrScriptUrl : new URL(file, directory).href);

export function canStoreOfflineOcr() {
  const controller = navigator.serviceWorker?.controller;
  return Boolean(ocrPackageBytes && globalThis.caches && controller?.scriptURL === new URL('sw.js', scope).href);
}

export async function hasOfflineOcr() {
  if (!canStoreOfflineOcr() || !await caches.has(name)) return false;
  const cache = await caches.open(name);
  return (await Promise.all(urls.map(url => cache.match(url)))).every(Boolean);
}

export async function downloadOfflineOcr() {
  if (!canStoreOfflineOcr()) throw new Error('ocr-offline-unavailable');
  // Cache.addAll inserts the complete set as one operation. A failed download never indicates ready.
  const cache = await caches.open(name);
  await cache.addAll(urls.map(url => new Request(url, {cache: 'reload'})));
}

export async function removeOfflineOcr() {
  if (!canStoreOfflineOcr()) return;
  await caches.delete(name);
}
