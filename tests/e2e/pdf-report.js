// Текст скачанного отчёта: читаем невидимый текстовый слой PDF (строки идут в порядке рисования).
import {readFile} from 'node:fs/promises';

export async function reportPdf(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const raw = (await readFile(await download.path())).toString('latin1');
  const text = [...raw.matchAll(/Tm <([0-9A-F]*)> Tj/g)]
    .map(m => (m[1].match(/.{4}/g) || []).map(h => String.fromCharCode(parseInt(h, 16))).join('')).join(' ');
  return {text, name: download.suggestedFilename(), pages: (raw.match(/\/Type \/Page /g) || []).length};
}
