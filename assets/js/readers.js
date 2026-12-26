// Чтение программы из файла в строки таблицы: Excel (ExcelJS), CSV/текст, PDF (pdf.js),
// фото и сканы (Tesseract — распознавание текста прямо в браузере, файл никуда не отправляется).
// Тяжёлые библиотеки загружаются только когда нужны.
import {loadExcelJS} from './export.js';
import {rowsFromText} from './program.js';
import {hasOfflineOcr, ocrDir, ocrScriptUrl} from './ocr-offline.js';

const here = p => new URL(p + new URL(import.meta.url).search, import.meta.url).href;


const cellText = v => {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map(t => t.text).join('');
    if ('result' in v) return cellText(v.result);
    if (v.text) return String(v.text);
    return '';
  }
  return String(v);
};

export async function readXlsx(buf) {
  const X = await loadExcelJS(), wb = new X.Workbook();
  await wb.xlsx.load(buf);
  const rows = [];
  wb.eachSheet(ws => {
    ws.eachRow({includeEmpty: false}, r => {
      const cells = [];
      for (let c = 1; c <= r.cellCount; c++) {
        const cell = r.getCell(c);
        // в объединённых ячейках значение только у главной — остальные пропускаем
        if (cell.isMerged && cell.master !== cell) { cells.push(''); continue; }
        cells.push(cellText(cell.value).trim());
      }
      rows.push(cells);
    });
    rows.push([]);
  });
  return rows;
}

let pdfjs = null;
async function loadPdf() {
  if (!pdfjs) {
    pdfjs = await import(here('../vendor/pdfjs/pdf.min.mjs'));
    pdfjs.GlobalWorkerOptions.workerSrc = here('../vendor/pdfjs/pdf.worker.min.mjs');
  }
  return pdfjs;
}

// PDF с текстом: собираем строки по координате y, ячейки — по x. Без текста (скан) — распознаём как фото.
export async function readPdf(buf, onStep) {
  const lib = await loadPdf();
  const doc = await lib.getDocument({data: new Uint8Array(buf), isEvalSupported: false}).promise;
  const rows = [];
  let chars = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), tc = await page.getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({s: i.str.trim(), x: i.transform[4], y: i.transform[5], h: Math.abs(i.transform[3]) || 8, w: i.width}));
    chars += items.reduce((n, i) => n + i.s.length, 0);
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) {
      const ln = lines.find(l => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.45));
      if (ln) ln.items.push(it); else lines.push({y: it.y, items: [it]});
    }
    for (const l of lines.sort((a, b) => b.y - a.y)) {
      const cells = [];
      for (const it of l.items.sort((a, b) => a.x - b.x)) {
        const last = cells[cells.length - 1];
        // кусочки одной ячейки (слова одного названия) склеиваем, если между ними нет промежутка
        if (last && it.x - last.end < it.h * 0.6 && !/^\d+[*xх×]\d+/.test(it.s)) { last.s += ' ' + it.s; last.end = it.x + it.w; }
        else cells.push({s: it.s, end: it.x + it.w});
      }
      rows.push(cells.map(c => c.s));
    }
    rows.push([]);
  }
  if (chars >= 30) return {rows, ocr: false};
  // скан без текстового слоя
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onStep && onStep(`Распознаю страницу ${p} из ${doc.numPages}…`);
    const page = await doc.getPage(p), vp = page.getViewport({scale: 2.5});
    const c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height;
    await page.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
    out.push(await ocrCanvas(c, onStep));
  }
  const text=out.join('\n');
  return {rows: rowsFromText(text, true), ocr: true, text};
}

function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = ocrScriptUrl;
    s.crossOrigin = 'anonymous';
    s.onload = () => (window.Tesseract ? res(window.Tesseract) : rej(new Error('ocr')));
    s.onerror = () => rej(new Error('ocr'));
    document.head.appendChild(s);
  });
}

// Подготовка снимка: крупнее, в оттенки серого, растянуть контраст, порог — так цифры
// и звёздочки в таблице читаются заметно лучше
export function prepare(src, scale) {
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  // крупнее — точнее, но площадь холста ограничена (в iOS ~16 млн пикселей)
  const k = scale || Math.min(3, Math.max(1, 1250 / w), Math.sqrt(15.5e6 / (w * h)));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', {willReadFrequently: true});
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) { const v = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000 | 0; px[i] = v; hist[v]++; }
  const n = px.length / 4;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255 && (acc += hist[lo]) < n * 0.02; lo++);
  acc = 0;
  for (; hi > 0 && (acc += hist[hi]) < n * 0.02; hi--);
  const span = Math.max(1, hi - lo);
  // тёмная тема мессенджера: светлый текст на тёмном фоне переворачиваем, иначе он не читается
  let dark = 0;
  for (let v = 0; v < 110; v++) dark += hist[v];
  const inv = dark > n * 0.6;
  for (let i = 0; i < px.length; i += 4) { const v = (px[i] - lo) * 255 / span; px[i] = px[i + 1] = px[i + 2] = (inv ? 255 - v > 150 : v > 150) ? 255 : 0; }
  // Длинные линии сетки мешают выделению строк. Короткие штрихи букв и цифр сохраняем.
  const cols = new Uint32Array(c.width), rows = new Uint32Array(c.height);
  for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
    if (px[i] === 0) { cols[x]++; rows[y]++; }
  }
  const borders = Array.from(cols, v => v > c.height * 0.58);
  if (borders.some(Boolean) && rows.some(v => v > c.width * 0.65)) {
    for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
      if (borders[x] || rows[y] > c.width * 0.65) px[i] = px[i + 1] = px[i + 2] = 255;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

// Наклон строк на снимке листа, в градусах: при верном угле тёмные точки собираются в плотные строки.
// Уже два градуса наклона ломают распознавание таблицы.
function skewOf(c) {
  const {width: w, height: h} = c, px = c.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data;
  const step = Math.max(1, Math.round(w / 700)), pts = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (px[(y * w + x) * 4] === 0) pts.push(x / step, y / step);
  const score = deg => {
    const k = Math.tan(deg * Math.PI / 180), bins = new Map();
    for (let i = 0; i < pts.length; i += 2) { const b = Math.round(pts[i + 1] - pts[i] * k); bins.set(b, (bins.get(b) || 0) + 1); }
    let s = 0;
    for (const v of bins.values()) s += v * v;
    return s;
  };
  const straight = score(0);
  let best = 0, top = straight;
  for (let d = -6; d <= 6; d += 0.25) { const s = score(d); if (s > top) { top = s; best = d; } }
  return Math.abs(best) >= 0.5 && top > straight * 1.1 ? best : 0;
}

function rotated(src, deg) {
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2); g.rotate(-deg * Math.PI / 180); g.drawImage(src, -w / 2, -h / 2);
  return c;
}

async function ocrCanvas(canvas, onStep) {
  let worker;
  if (!navigator.onLine && !await hasOfflineOcr().catch(() => false)) throw new Error('ocr-offline');
  try {
    const T = await loadTesseract();
    // При ошибке языковой модели Tesseract 7 вызывает errorHandler, но может не завершить createWorker.
    worker = await new Promise((resolve, reject) => T.createWorker('rus+eng', 1, {
      errorHandler: reject,
      workerPath: ocrDir + '/worker.min.js', workerBlobURL: false, cacheMethod: 'none', corePath: ocrDir, langPath: ocrDir,
      logger: m => { if (onStep && m.status === 'recognizing text') onStep(`Распознаю текст… ${Math.round(m.progress * 100)}%`); },
    }).then(resolve, reject));
    const {data} = await worker.recognize(canvas);
    return data.text;
  } catch { throw new Error('ocr'); }
  finally { if (worker) await worker.terminate(); }
}

export async function readImage(file, onStep) {
  onStep && onStep('Готовлю фото…');
  const bmp = await createImageBitmap(file);
  let c = prepare(bmp);
  const skew = skewOf(c);
  if (skew) c = prepare(rotated(bmp, skew));
  bmp.close && bmp.close();
  onStep && onStep('Запускаю распознавание текста…');
  const text = await ocrCanvas(c, onStep);
  return {rows: rowsFromText(text, true), ocr: true, text};
}

// Любой поддерживаемый файл → {rows, ocr, kind}
export async function readProgramFile(file, onStep) {
  const name = (file.name || '').toLowerCase(), type = file.type || '';
  if (/\.xlsx$/.test(name) || /spreadsheetml/.test(type)) return {rows: await readXlsx(await file.arrayBuffer()), ocr: false, kind: 'xlsx'};
  if (/\.xls$/.test(name)) throw Object.assign(new Error('xls'), {code: 'xls'});
  if (/\.pdf$/.test(name) || type === 'application/pdf') return {...await readPdf(await file.arrayBuffer(), onStep), kind: 'pdf'};
  if (/^image\//.test(type) || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/.test(name)) return {...await readImage(file, onStep), kind: 'photo'};
  if (/\.csv$/.test(name) || type === 'text/csv') {
    const t = await file.text(), sep = (t.match(/;/g) || []).length >= (t.match(/,/g) || []).length ? ';' : ',';
    return {rows: t.split(/\r?\n/).map(l => l.split(sep).map(c => c.replace(/^"|"$/g, ''))), ocr: false, kind: 'csv'};
  }
  if (/^text\//.test(type) || /\.(txt|md|text)$/.test(name)) {
    const text=await file.text();
    return {rows:rowsFromText(text),ocr:false,kind:'text',text};
  }
  if (/\.docx?$/.test(name)) throw Object.assign(new Error('doc'), {code: 'doc'});
  throw Object.assign(new Error('type'), {code: 'type'});
}
