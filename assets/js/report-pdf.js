// Отчёт о программе файлом PDF (A4) по макету: без печати и без библиотек.
// Страницы рисуются на canvas и кладутся в PDF картинками; поверх лежит невидимый текст,
// чтобы отчёт можно было искать и копировать.
const W = 794, H = 1123, M = 48, CW = W - M * 2, SCALE = 2, BOTTOM = H - 72;
const C = {ink: '#111111', mute: '#666666', faint: '#8a8a8a', line: '#e6e6e6', soft: '#f6f6f6', acc: '#d62d20', up: '#1c7c35', down: '#c42a1e'};
const font = (size, weight = 400) => `${weight} ${size}px Inter, system-ui, sans-serif`;

function layout(doc) {
  const pages = [];
  let ctx, runs, y;
  const text = (s, x, yy, {size = 11, weight = 400, color = C.ink, right = false} = {}) => {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    const left = right ? x - ctx.measureText(s).width : x;
    ctx.fillText(s, left, yy);
    runs.push({s: String(s), x: left, y: yy, size});
  };
  const wrap = (s, width, size, weight) => {
    ctx.font = font(size, weight);
    const out = [];
    for (const part of String(s ?? '').split('\n')) {
      let line = '';
      for (const word of part.split(/\s+/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word;
        if (ctx.measureText(next).width <= width) { line = next; continue; }
        if (line) out.push(line);
        line = word;
        // Слово длиннее колонки режем по буквам, иначе оно наедет на соседнюю.
        while (ctx.measureText(line).width > width && line.length > 1) {
          let n = line.length - 1;
          while (n > 1 && ctx.measureText(line.slice(0, n)).width > width) n--;
          out.push(line.slice(0, n));
          line = line.slice(n);
        }
      }
      if (line) out.push(line);
    }
    return out;
  };
  const rect = (x, yy, w, h, color, r = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (r && ctx.roundRect) ctx.roundRect(x, yy, w, h, r); else ctx.rect(x, yy, w, h);
    ctx.fill();
  };
  const addPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = 'alphabetic';
    runs = [];
    pages.push({canvas, ctx, runs});
    rect(0, 0, W, H, '#ffffff');
    rect(M, 48, 20, 20, C.acc, 4);
    text(doc.brand.slice(0, 1), M + 6, 62, {size: 11, weight: 700, color: '#ffffff'});
    text(doc.brand, M + 28, 63, {size: 13, weight: 700});
    text(pages.length === 1 ? doc.date : doc.title, W - M, 63, {size: 11, color: C.mute, right: true});
    rect(M, 79, CW, 1.5, C.ink);
    y = 100;
  };
  const block = (s, {size = 11, weight = 400, color = C.ink, lead = 1.4, gap = 4} = {}) => {
    for (const line of wrap(s, CW, size, weight)) { y += size * lead; text(line, M, y, {size, weight, color}); }
    y += gap;
  };

  addPage();
  if (doc.status) {
    ctx.font = font(10, 600);
    rect(M, y, ctx.measureText(doc.status).width + 20, 22, C.soft, 11);
    text(doc.status, M + 10, y + 15, {size: 10, weight: 600, color: C.mute});
    y += 30;
  }
  block(doc.kicker, {size: 13, color: C.mute, gap: 2});
  block(doc.name, {size: 28, weight: 700, lead: 1.2, gap: 8});
  if (doc.sub) block(doc.sub, {size: 12, color: C.mute, gap: 14});

  const tileW = (CW - 20) / 3;
  for (let i = 0; i < doc.tiles.length; i += 3) {
    const row = doc.tiles.slice(i, i + 3).map(([label, value, note, cls]) => ({value, cls, label: wrap(label.toLocaleUpperCase(), tileW - 24, 9, 600), note: wrap(note || '', tileW - 24, 10)}));
    const h = Math.max(...row.map(t => 44 + t.label.length * 12 + t.note.length * 14));
    row.forEach((t, k) => {
      const x = M + k * (tileW + 10);
      rect(x, y, tileW, h, C.soft, 8);
      t.label.forEach((s, n) => text(s, x + 12, y + 18 + n * 12, {size: 9, weight: 600, color: C.mute}));
      const top = y + 18 + t.label.length * 12;
      text(t.value, x + 12, top + 16, {size: 22, weight: 700, color: C[t.cls] || C.ink});
      t.note.forEach((s, n) => text(s, x + 12, top + 34 + n * 14, {size: 10, color: C.mute}));
    });
    y += h + 10;
  }

  // Ячейка: строки текста или пары «название — значение».
  const measure = (cell, width) => {
    const items = [];
    let h = 0;
    if (cell.metrics) {
      const lw = Math.min(100, width * .42);
      for (const [label, value, cls] of cell.metrics) {
        const l = wrap(label, lw - 8, 10.5), v = wrap(value, width - lw, 10.5, 600);
        items.push({h, label: l, value: v, lw, color: C[cls] || C.ink});
        h += Math.max(l.length, v.length) * 13.5 + 4;
      }
    } else {
      for (const line of cell.lines) for (const s of wrap(line.t, width - 8, line.size || 11, line.weight)) {
        items.push({h, s, size: line.size || 11, weight: line.weight, color: line.color});
        h += (line.size || 11) * 1.35;
      }
    }
    return {items, h};
  };
  for (const table of doc.tables) {
    const head = table.cols.map(([title, width]) => wrap(title.toLocaleUpperCase(), width - 8, 8.5, 600));
    const headH = Math.max(...head.map(x => x.length)) * 11 + 10;
    const heading = title => {
      y += 26;
      text(title, M, y, {size: 15, weight: 700});
      y += 10;
      let x = M;
      table.cols.forEach(([, width, right], i) => {
        head[i].forEach((s, n) => text(s, right ? x + width - 8 : x, y + 9 + n * 11, {size: 8.5, weight: 600, color: C.mute, right}));
        x += width;
      });
      y += headH;
      rect(M, y, CW, 1.5, C.ink);
      y += 1.5;
    };
    let first = true, group = null;
    for (const row of table.rows) {
      const draw = fresh => row.cells.map((cell, i) => measure(row.group != null && i === 0 && !fresh && row.group === group ? {lines: []} : cell, table.cols[i][1]));
      let cells = draw(false);
      let h = Math.max(...cells.map(c => c.h)) + 16;
      if (y + h + (first ? 36 + headH : 0) > BOTTOM) {
        addPage();
        y -= 10;
        heading(first ? table.title : table.title + ' · ' + doc.more);
        cells = draw(true);
        h = Math.max(...cells.map(c => c.h)) + 16;
      } else if (first) heading(table.title);
      first = false;
      group = row.group;
      let x = M;
      cells.forEach((cell, i) => {
        const [, width, right] = table.cols[i];
        for (const item of cell.items) {
          const top = y + 17 + item.h;
          if (item.value) {
            item.label.forEach((s, n) => text(s, x, top + n * 13.5, {size: 10.5, color: C.mute}));
            item.value.forEach((s, n) => text(s, x + item.lw, top + n * 13.5, {size: 10.5, weight: 600, color: item.color}));
          } else text(item.s, right ? x + width - 8 : x, top, {size: item.size, weight: item.weight, color: item.color || C.ink, right});
        }
        x += width;
      });
      y += h;
      rect(M, y, CW, 1, C.line);
    }
  }

  if (doc.note) {
    const lines = wrap(doc.note.text, CW - 24, 10.5);
    const h = lines.length * 14 + 40;
    y += 18;
    if (y + h > BOTTOM) addPage();
    rect(M, y, CW, h, C.soft, 8);
    text(doc.note.title, M + 12, y + 20, {size: 11, weight: 700});
    lines.forEach((s, n) => text(s, M + 12, y + 36 + n * 14, {size: 10.5, color: C.mute}));
  }

  pages.forEach((page, i) => {
    ({ctx, runs} = page);
    text(doc.footer, M, H - 40, {size: 9, color: C.faint});
    text(doc.page(i + 1, pages.length), W - M, H - 40, {size: 9, color: C.faint, right: true});
  });
  return pages;
}

const hex = n => n.toString(16).padStart(4, '0').toUpperCase();
const codes = s => Array.from({length: s.length}, (_, i) => s.charCodeAt(i));

function toUnicode(used) {
  const high = [...new Set([...used].map(c => c >> 8))].sort((a, b) => a - b);
  const ranges = high.map(h => `<${hex(h << 8)}> <${hex((h << 8) | 255)}> <${hex(h << 8)}>`);
  let body = '';
  for (let i = 0; i < ranges.length; i += 100) body += `${Math.min(100, ranges.length - i)} beginbfrange\n${ranges.slice(i, i + 100).join('\n')}\nendbfrange\n`;
  return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${body}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
}

function writePdf(pages, title) {
  const chunks = [], offsets = [];
  let size = 0;
  const put = data => {
    const bytes = typeof data === 'string' ? Uint8Array.from(data, ch => ch.charCodeAt(0) & 255) : data;
    chunks.push(bytes);
    size += bytes.length;
  };
  const obj = (id, dict, stream) => {
    offsets[id] = size;
    put(`${id} 0 obj\n`);
    if (stream == null) put(dict + '\n');
    else {
      put(`${dict.slice(0, -2)} /Length ${stream.length} >>\nstream\n`);
      put(stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  };
  const used = new Set();
  for (const page of pages) for (const run of page.runs) for (const c of codes(run.s)) used.add(c);
  const info = 7, first = 8, pt = 595.28 / W;
  put('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 3} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type0 /BaseFont /Helvetica /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 6 0 R >>');
  obj(4, '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Helvetica /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 500 /CIDToGIDMap /Identity >>');
  obj(5, '<< /Type /FontDescriptor /FontName /Helvetica /Flags 32 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 >>');
  obj(6, '<< >>', Uint8Array.from(toUnicode(used), ch => ch.charCodeAt(0)));
  obj(info, `<< /Title <FEFF${codes(title).map(hex).join('')}> >>`);
  pages.forEach((page, i) => {
    const id = first + i * 3;
    const jpeg = Uint8Array.from(atob(page.canvas.toDataURL('image/jpeg', .92).split(',')[1]), ch => ch.charCodeAt(0));
    const content = `q 595.28 0 0 841.89 0 0 cm /Im Do Q\nBT 3 Tr\n${page.runs.map(r => `/F ${(r.size * pt).toFixed(2)} Tf 1 0 0 1 ${(r.x * pt).toFixed(2)} ${(841.89 - r.y * pt).toFixed(2)} Tm <${codes(r.s).map(hex).join('')}> Tj`).join('\n')}\nET`;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F 3 0 R >> /XObject << /Im ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    obj(id + 1, '<< >>', Uint8Array.from(content, ch => ch.charCodeAt(0)));
    obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${page.canvas.width} /Height ${page.canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>`, jpeg);
  });
  const xref = size, count = offsets.length;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) put(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, {type: 'application/pdf'});
}

export async function downloadReport(doc) {
  await Promise.all([400, 600, 700].map(w => document.fonts?.load(font(11, w), 'Аa').catch(() => null)));
  const blob = writePdf(layout(doc), doc.title);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  // Имя файла — название отчёта.
  a.download = doc.title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
