// Картинки «Поделиться» по макетам «Соцсети · …»: canvas в размере публикации, координаты из макетов.
const DARK = {bg: '#111111', ink: '#ffffff', mute: '#9a9a9a', dim: '#7a7a7a', tile: '#252525', line: '#2c2c2c', good: '#46b989', pill: '#1b2d23'};
const LIGHT = {bg: '#ffffff', ink: '#111111', mute: '#5c5c5c', dim: '#8a8a8a', tile: '#f5f5f5', line: '#e3e3e3', good: '#1f7a3a', pill: '#e6f1e9'};
const SOFT = {...LIGHT, bg: '#f5f5f5', tile: '#ffffff', line: '#e3e3e3'};
const RED = {bg: '#d62d20', ink: '#ffffff', mute: '#f7d0cd', dim: '#f7d0cd', tile: '#b3271c', line: '#b3271c', good: '#ffffff'};
const ACC = '#d62d20', W = 1080, PAD = 88, WIDE = W - PAD * 2;
const font = (size, weight = 400) => `${weight} ${size}px Inter, system-ui, sans-serif`;
const ru = v => String(v).replace('.', ',');
const dayMonth = d => new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'long', timeZone: 'UTC'}).format(Date.parse(d + 'T00:00:00Z'));
const dotted = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

function pen(height, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rect = (x, y, w, h, color, r = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, h / 2)); else ctx.rect(x, y, w, h);
    ctx.fill();
  };
  const set = (size, weight, space = 0) => {
    ctx.font = font(size, weight);
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${space}px`;
  };
  const width = (s, size, weight = 400) => { set(size, weight); return ctx.measureText(String(s)).width; };
  // Текст не выходит за отведённую ширину: сначала уменьшаем кегль, потом обрезаем.
  const text = (s, x, y, {size = 30, weight = 400, color = theme.ink, align = 'left', max = WIDE, space = 0} = {}) => {
    let px = size;
    set(px, weight, space);
    let value = String(s);
    while (ctx.measureText(value).width > max && px > size * .7) set(--px, weight, space);
    while (ctx.measureText(value).width > max && value.length > 2) value = value.slice(0, -2) + '…';
    const own = ctx.measureText(value).width;
    ctx.fillStyle = color;
    ctx.fillText(value, align === 'right' ? x - own : align === 'center' ? x - own / 2 : x, y);
    return own;
  };
  const wrap = (s, size, weight, max) => {
    set(size, weight);
    const lines = [];
    let line = '';
    for (const word of String(s).split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > max) { lines.push(line); line = word; } else line = next;
    }
    return [...lines, line];
  };
  const brand = (right = '', {x = PAD, y = 96, wide = WIDE, weight = 400} = {}) => {
    const red = theme === RED;
    rect(x, y, 56, 56, red ? '#ffffff' : ACC, 12);
    text('S', x + 28, y + 40, {size: 34, weight: 800, color: red ? ACC : '#ffffff', align: 'center'});
    text('STREBIVO', x + 72, y + 41, {size: 36, weight: 800});
    if (right) text(right, x + wide, y + 40, {size: 34, weight, color: theme.mute, align: 'right', max: wide / 2});
  };
  const tile = (t, x, y, w, h, {value = 48, label = 26, back} = {}) => {
    const fill = back || (t.accent ? ACC : theme.tile);
    rect(x, y, w, h, fill, 28);
    text(t.value, x + 28, y + 20 + value, {size: value, weight: 800, color: t.accent ? '#ffffff' : t.good ? theme.good : theme.ink, max: w - 44});
    text(t.label, x + 28, y + 30 + value + label, {size: label, color: t.accent ? '#ffd9d6' : theme.mute, max: w - 44});
    if (t.note) text(t.note, x + 28, y + 40 + value + label * 2, {size: label - 2, weight: 700, color: theme.mute, max: w - 44});
  };
  const tiles = (list, y, h, options = {}) => {
    const cols = options.cols || Math.max(list.length, 1), gap = options.gap || 20, w = (WIDE - gap * (cols - 1)) / cols;
    list.forEach((t, i) => tile(t, PAD + (i % cols) * (w + gap), y + Math.floor(i / cols) * (h + gap), w, h, options));
  };
  if (theme.bg) { ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, W, height); }
  return {canvas, ctx, rect, text, width, wrap, brand, tile, tiles, theme};
}

const signature = (p, y, left = '') => {
  if (left) p.text(left, PAD, y, {size: 30, color: p.theme.dim, max: 360});
  p.text('Дневник тренировок STREBIVO', left ? W - PAD : PAD, y, {size: 30, color: p.theme.dim, align: left ? 'right' : 'left'});
};

function workoutStory(c) {
  const p = pen(1920, DARK);
  p.brand(dayMonth(c.date));
  p.text('СИЛОВАЯ ТРЕНИРОВКА', PAD, 300, {size: 31, weight: 700, color: '#e2453a', space: 3});
  if (c.ton) {
    p.text(c.ton, PAD - 6, 560, {size: 270, weight: 800, space: -6});
    p.text('поднято за тренировку', PAD, 604, {size: 41, color: p.theme.mute});
  } else p.text(c.title, PAD, 470, {size: 110, weight: 800});
  p.tiles(c.tiles, 686, 150, {value: 54, label: 29, gap: 24});
  const fit = 7, shown = c.list.length > fit ? c.list.slice(0, fit - 1) : c.list;
  shown.forEach((row, i) => {
    const y = 962 + i * 125;
    p.text(row.name, PAD, y, {size: 36, weight: 700, max: row.record ? 750 : WIDE});
    p.text(row.detail, PAD, y + 42, {size: 29, color: p.theme.mute});
    if (row.record) {
      p.rect(W - PAD - 130, y - 8, 130, 48, ACC, 24);
      p.text('рекорд', W - PAD - 65, y + 25, {size: 26, weight: 700, color: '#ffffff', align: 'center'});
    }
    if (i < c.list.length - 1 && i < fit - 1) p.rect(PAD, y + 68, WIDE, 2, p.theme.line);
  });
  if (shown.length < c.list.length) p.text(`+ ещё ${c.list.length - shown.length} упр.`, PAD, 962 + shown.length * 125, {size: 32, color: p.theme.mute});
  signature(p, 1822, c.gym);
  return p.canvas;
}

function workoutPost(c) {
  const p = pen(1350, SOFT);
  p.brand(`${dotted(c.date)}.${c.date.slice(0, 4)}`);
  const meta = ['силовая', c.time].filter(Boolean).join(' · ');
  if (c.ton) {
    const w = p.text(c.ton, PAD - 4, 400, {size: 200, weight: 800, space: -5, max: 600});
    p.text('тоннаж', PAD + w + 30, 334, {size: 34, color: p.theme.mute, max: WIDE - w - 30});
    p.text(meta, PAD + w + 30, 380, {size: 34, weight: 700, max: WIDE - w - 30});
  } else {
    p.text(c.title, PAD, 340, {size: 100, weight: 800});
    p.text(meta, PAD, 400, {size: 34, weight: 700});
  }
  const col = (WIDE - 16) / 2, shown = c.list.slice(0, 6);
  let y = 478;
  for (let i = 0; i < shown.length; i += 2) {
    const pair = shown.slice(i, i + 2).map(row => ({row, lines: p.wrap(row.name, 30, 700, col - 48).slice(0, 2)}));
    const heights = pair.map(x => 80 + x.lines.length * 34 + (x.row.record ? 34 : 0));
    pair.forEach(({row, lines}, k) => {
      const x = PAD + k * (col + 16);
      p.rect(x, y, col, heights[k], row.record ? '#111111' : '#ffffff', 24);
      lines.forEach((line, n) => p.text(line, x + 24, y + 50 + n * 34, {size: 30, weight: 700, color: row.record ? '#ffffff' : p.theme.ink, max: col - 48}));
      const below = y + 50 + lines.length * 34 + 4;
      p.text(row.detail, x + 24, below, {size: 26, color: row.record ? '#b5b5b5' : p.theme.mute, max: col - 48});
      if (row.record) p.text('● рекорд', x + 24, below + 34, {size: 23, weight: 700, color: '#f0473a'});
    });
    y += Math.max(...heights) + 16;
  }
  p.text(c.summary, PAD, 1248, {size: 32, weight: 700, max: 560});
  const more = c.list.length - shown.length;
  if (more > 0) p.text(`+ ещё ${more} ${c.moreWord(more)}`, W - PAD, 1248, {size: 32, color: p.theme.mute, align: 'right', max: 360});
  return p.canvas;
}

function recordStory(c) {
  const p = pen(1920, RED);
  p.brand(dayMonth(c.date));
  p.text('НОВЫЙ РЕКОРД', PAD, 492, {size: 46, weight: 800, space: 4});
  const name = p.wrap(c.ex, 72, 800, WIDE).slice(0, 3);
  name.forEach((line, i) => p.text(line, PAD, 607 + i * 80, {size: 72, weight: 800}));
  const y = 1042 + (name.length - 2) * 80;
  const big = c.weighted ? ru(c.w) : String(c.r);
  const w = p.text(big, PAD - 8, y, {size: 390, weight: 800, space: -10, max: 660});
  p.text(c.weighted ? 'кг' : 'повт.', PAD + w + 30, y - 138, {size: 91, weight: 800, max: WIDE - w - 30});
  if (c.weighted) p.text(`× ${c.r}`, PAD + w + 30, y - 46, {size: 91, weight: 800, max: WIDE - w - 30});
  const was = p.width(c.was, 36), delta = c.delta ? p.width(c.delta, 36, 800) + 24 : 0;
  p.rect(PAD, y + 62, was + delta + 64, 90, p.theme.tile, 24);
  p.text(c.was, PAD + 32, y + 120, {size: 36});
  if (c.delta) p.text(c.delta, PAD + 56 + was, y + 120, {size: 36, weight: 800});
  signature(p, 1822);
  return p.canvas;
}

function recordPost(list) {
  const p = pen(1080, DARK);
  p.brand();
  const badge = list[0].badge, w = p.width(badge, 28, 700) + 48;
  p.rect(W - PAD - w, 96, w, 56, ACC, 28);
  p.text(badge, W - PAD - w / 2, 134, {size: 28, weight: 700, color: '#ffffff', align: 'center'});
  list.forEach((c, i) => {
    const y = 312 + i * 160;
    p.rect(PAD, y, WIDE, 2, p.theme.line);
    p.text(c.ex, PAD, y + 58, {size: 30, color: p.theme.mute});
    const value = p.text(c.weighted ? `${ru(c.w)} кг × ${c.r}` : c.reps, PAD, y + 124, {size: 62, weight: 800, max: 560});
    p.text(c.note, W - PAD, y + 128, {size: 24, weight: 700, color: DARK.good, align: 'right', max: WIDE - value - 30});
  });
  p.rect(PAD, 312 + list.length * 160, WIDE, 2, p.theme.line);
  p.text(list[0].foot, PAD, 988, {size: 28, color: p.theme.dim});
  return p.canvas;
}

// Стикер — только белая карточка на прозрачном фоне: накладывается на своё фото.
function sticker(c) {
  const h = c.best ? 425 : 320, p = pen(h, {...LIGHT, bg: ''});
  p.rect(0, 0, W, h, '#ffffff', 56);
  p.brand(dotted(c.date), {x: 52, y: 48, wide: W - 104});
  const time = c.dur ? `${Math.floor(c.dur / 60)}:${String(c.dur % 60).padStart(2, '0')}` : '';
  const cells = [c.ton && [c.ton, 'тоннаж'], time && [time, 'время'], c.records && [String(c.records), 'рекорды', ACC], c.gymName && [c.gymName, 'зал']].filter(Boolean).slice(0, 3);
  cells.forEach(([value, label, color], i) => {
    const width = (W - 104) / Math.max(cells.length, 3), left = 52 + i * width;
    p.text(value, left, 220, {size: 80, weight: 800, color: color || p.theme.ink, max: width - 20});
    p.text(label, left, 266, {size: 30, color: p.theme.mute});
  });
  if (c.best) {
    p.rect(52, 308, W - 104, 80, LIGHT.tile, 20);
    p.text(`🏆 ${c.best}`, 78, 361, {size: 36, weight: 700, max: W - 156});
  }
  return p.canvas;
}

function weekStory(c) {
  const p = pen(1920, DARK);
  p.brand(c.range);
  p.text('МОЯ НЕДЕЛЯ', PAD, 300, {size: 31, weight: 700, color: '#e2453a', space: 3});
  p.text(c.title, PAD - 4, 440, {size: 120, weight: 800, space: -2});
  weekBars(p, c, 864, 340, '#f5f5f5', true);
  c.tiles.forEach((t, i) => p.tile(t, PAD + (i % 2) * 462, 1014 + Math.floor(i / 2) * 210, 442, t.note ? 190 : 156, {value: 58, label: 29}));
  signature(p, 1822);
  return p.canvas;
}

function weekBars(p, c, base, tall, color, values) {
  const max = Math.max(...c.bars.map(b => b.size), 1);
  c.bars.forEach((b, i) => {
    const x = PAD + i * 134, h = b.size ? Math.max(16, b.size / max * tall) : 8;
    p.rect(x, base - h, 100, h, b.size ? (b.peak ? ACC : color) : p.theme.line, b.size ? 16 : 4);
    if (values) p.text(b.value, x + 50, base + 36, {size: 27, weight: 700, color: b.size ? p.theme.ink : p.theme.dim, align: 'center', max: 110});
    p.text(b.day, x + 50, base + (values ? 74 : 36), {size: 27, color: p.theme.mute, align: 'center'});
  });
}

function weekPost(c) {
  const p = pen(1350, SOFT);
  p.brand(c.range);
  const head = c.total || c.title;
  const w = p.text(head, PAD - 4, 364, {size: c.total ? 180 : 100, weight: 800, space: -4, max: c.total ? 620 : WIDE});
  if (c.total) {
    p.text('за неделю', PAD + w + 30, 312, {size: 34, color: p.theme.mute, max: WIDE - w - 30});
    if (c.delta) p.text(`${c.delta} к прошлой`, PAD + w + 30, 354, {size: 34, weight: 700, color: p.theme.mute, max: WIDE - w - 30});
  }
  weekBars(p, c, 682, 240, '#111111', false);
  p.tiles(c.postTiles, 1122, 132, {value: 48, label: 24, gap: 16});
  return p.canvas;
}

function programStory(c) {
  const p = pen(1920, DARK);
  p.brand(dayMonth(c.date));
  badge(p, PAD, 292);
  c.nameLines = p.wrap(c.name, 103, 800, WIDE).slice(0, 2);
  let y = 468;
  for (const line of c.nameLines) { p.text(line, PAD, y, {size: 103, weight: 800, space: -2}); y += 103; }
  p.text(c.short, PAD, y - 40, {size: 33, color: p.theme.mute});
  if (c.strength) {
    p.text(c.strength.value, PAD - 8, y + 290, {size: 280, weight: 800, color: p.theme.good, space: -8});
    p.text(['сила', c.strength.note].filter(Boolean).join(' · '), PAD, y + 345, {size: 33, color: p.theme.mute});
  }
  p.tiles(c.tiles.map(t => ({...t, label: t.label.replace('рабочие ', '')})), 1098, 130, {value: 48, label: 26});
  if (c.growth.length) {
    p.text('Лучший рост', PAD, 1598, {size: 29, weight: 700, color: p.theme.mute});
    c.growth.forEach((row, i) => {
      const w = p.text(row.pct, W - PAD, 1664 + i * 69, {size: 36, weight: 700, color: p.theme.good, align: 'right', max: 300});
      p.text(row.name, PAD, 1664 + i * 69, {size: 36, weight: 700, max: WIDE - w - 30});
    });
  }
  return p.canvas;
}

function badge(p, x, y) {
  const w = p.width('✓ программа завершена', 29, 700) + 52;
  p.rect(x, y, w, 58, p.theme.pill, 29);
  p.text('✓ программа завершена', x + 26, y + 39, {size: 29, weight: 700, color: p.theme.good});
}

function programPost(c) {
  const p = pen(1350, LIGHT);
  p.brand();
  badge(p, W - PAD - p.width('✓ программа завершена', 29, 700) - 52, 95);
  let y = 324;
  for (const line of p.wrap(c.name, 96, 800, WIDE).slice(0, 2)) { p.text(line, PAD, y, {size: 96, weight: 800, space: -2}); y += 98; }
  p.wrap(c.sub, 30, 400, WIDE).slice(0, 2).forEach((line, i) => p.text(line, PAD, y - 36 + i * 36, {size: 30, color: p.theme.mute}));
  if (c.strength) {
    const w = p.text(c.strength.value, PAD - 4, 744, {size: 190, weight: 800, color: p.theme.good, space: -5, max: 640});
    p.text('сила', PAD + w + 36, 676, {size: 40, weight: 700});
    p.text(c.strength.note, PAD + w + 36, 724, {size: 30, color: p.theme.mute, max: WIDE - w - 36});
  }
  p.tiles(c.tiles, 816, 134, {value: 48, label: 24, gap: 16});
  if (c.growth.length) {
    p.text('Лучший рост', PAD, 1110, {size: 26, weight: 700, color: p.theme.mute});
    c.growth.forEach((row, i) => {
      const w = p.text(row.value, W - PAD, 1156 + i * 46, {size: 30, weight: 700, color: p.theme.good, align: 'right', max: 500});
      p.text(row.name, PAD, 1156 + i * 46, {size: 30, weight: 700, max: WIDE - w - 30});
    });
  }
  return p.canvas;
}

function growthStory(c) {
  const p = pen(1920, RED);
  p.brand(c.program);
  p.text(c.kicker, PAD, 545, {size: 41, weight: 800, space: 3});
  const name = p.wrap(c.name, 86, 800, WIDE).slice(0, 2);
  name.forEach((line, i) => p.text(line, PAD, 662 + i * 92, {size: 86, weight: 800, space: -1}));
  const shift = (name.length - 1) * 92;
  p.text(c.short, PAD, 712 + shift, {size: 33, color: p.theme.mute});
  let x = PAD;
  x += p.text(c.first, x, 960 + shift, {size: 144, weight: 800, color: '#fbe0de', max: 320}) + 30;
  x += p.text('→', x, 945 + shift, {size: 86, color: '#fbe0de'}) + 30;
  x += p.text(c.lastValue, x, 960 + shift, {size: 240, weight: 800, space: -6, max: W - PAD - x - 110}) + 26;
  p.text('кг', x, 960 + shift, {size: 86, weight: 800});
  const w = p.width(c.gain, 45, 800) + 56;
  p.rect(PAD, 1030 + shift, w, 94, p.theme.tile, 26);
  p.text(c.gain, PAD + 28, 1092 + shift, {size: 45, weight: 800});
  p.text('Рост по весу при одинаковых повторах', PAD, 1822, {size: 30, color: p.theme.mute});
  return p.canvas;
}

function growthPost(c) {
  const p = pen(1350, DARK);
  p.brand(c.program);
  const name = p.wrap(c.name, 84, 800, WIDE).slice(0, 2);
  name.forEach((line, i) => p.text(line, PAD, 314 + i * 88 - (name.length - 1) * 40, {size: 84, weight: 800, space: -1}));
  const s = (name.length - 1) * 48;
  p.text(c.sub, PAD, 358 + s, {size: 30, color: p.theme.mute});
  let x = PAD;
  x += p.text(c.first, x, 524 + s, {size: 124, weight: 800, color: '#767676', max: 340}) + 28;
  x += p.text('→', x, 512 + s, {size: 80, color: '#767676'}) + 28;
  p.text(c.last, x, 524 + s, {size: 124, weight: 800, max: W - PAD - x});
  p.text(c.delta, PAD, 590 + s, {size: 44, weight: 800, color: p.theme.good});
  const values = c.points.map(q => q.value), lo = Math.min(...values), hi = Math.max(...values);
  for (let i = 0; i < 3; i++) p.rect(PAD, 694 + i * 110, WIDE, 2, p.theme.line);
  const xy = c.points.map((q, i) => [PAD + 30 + i * (WIDE - 60) / Math.max(1, c.points.length - 1), 914 - (q.value - lo) / (hi - lo || 1) * 190]);
  p.ctx.strokeStyle = ACC;
  p.ctx.lineWidth = 8;
  p.ctx.beginPath();
  xy.forEach(([px, py], i) => (i ? p.ctx.lineTo(px, py) : p.ctx.moveTo(px, py)));
  p.ctx.stroke();
  xy.forEach(([px, py], i) => {
    p.ctx.fillStyle = i === xy.length - 1 ? ACC : DARK.bg;
    p.ctx.beginPath();
    p.ctx.arc(px, py, 16, 0, Math.PI * 2);
    p.ctx.fill();
    p.ctx.stroke();
  });
  const marks = c.points.length > 2 ? [0, Math.floor((c.points.length - 1) / 2), c.points.length - 1] : c.points.map((_, i) => i);
  marks.forEach((i, n) => {
    const q = c.points[i], align = !n ? 'left' : n === marks.length - 1 ? 'right' : 'center';
    const px = !n ? PAD : n === marks.length - 1 ? W - PAD : xy[i][0];
    p.text(`${ru(q.value)} кг`, px, 984, {size: 28, weight: 700, align});
    p.text(n ? dotted(q.date) : 'первая запись', px, 1018, {size: 24, color: p.theme.dim, align});
  });
  p.text('Рост по весу при одинаковых повторах — так считает дневник', PAD, 1248, {size: 26, color: p.theme.dim});
  return p.canvas;
}

function year(c, story) {
  const p = pen(story ? 1920 : 1080, SOFT);
  p.brand(c.year, {weight: story ? 400 : 700});
  const months = ['янв', 'мар', 'май', 'июл', 'сен', 'ноя', 'дек'];
  const iso = t => new Date(t).toISOString().slice(0, 10);
  if (story) {
    p.text(String(c.count), PAD - 10, 596, {size: 370, weight: 800, space: -12});
    p.text(`${c.unit} за год`, PAD, 676, {size: 60, weight: 800});
    // Последние 16 недель: столбец — день недели, строка — неделя.
    const last = Date.parse(c.date + 'T00:00:00Z'), monday = last - (new Date(last).getUTCDay() + 6) % 7 * 864e5;
    for (let row = 0; row < 16; row++) {
      for (let day = 0; day < 7; day++) {
        const t = monday - (15 - row) * 7 * 864e5 + day * 864e5;
        if (t <= last) p.rect(PAD + day * 132, 770 + row * 39, 115, 31, c.days.has(iso(t)) ? ACC : '#e3e3e3', 10);
      }
    }
    ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].forEach((d, i) => p.text(d, PAD + 57 + i * 132, 1440, {size: 26, color: p.theme.mute, align: 'center'}));
    p.tiles(c.tiles, 1662, 162, {cols: 2, value: 65, label: 29, gap: 16});
    return p.canvas;
  }
  const w = p.text(String(c.count), PAD - 6, 386, {size: 220, weight: 800, space: -7});
  p.text(c.unit, PAD + w + 30, 316, {size: 46, weight: 800, max: WIDE - w - 30});
  p.text('за год', PAD + w + 30, 370, {size: 46, color: p.theme.mute});
  const jan = Date.parse(c.year + '-01-01T00:00:00Z'), offset = (new Date(jan).getUTCDay() + 6) % 7, step = WIDE / 53;
  for (let n = 0; n + offset < 371; n++) {
    const date = iso(jan + n * 864e5);
    if (date.slice(0, 4) !== c.year) break;
    const i = n + offset;
    p.rect(PAD + Math.floor(i / 7) * step, 454 + (i % 7) * step, step - 4, step - 4, c.days.has(date) ? ACC : '#e3e3e3', 4);
  }
  months.forEach((m, i) => p.text(m, i === 6 ? W - PAD : PAD + i * WIDE / 6.5, 598, {size: 24, color: p.theme.mute, align: i === 6 ? 'right' : 'left'}));
  p.tiles(c.tiles, 850, 142, {cols: 2, value: 56, label: 26, gap: 16});
  return p.canvas;
}

function beforeAfter(c, story) {
  const p = pen(story ? 1920 : 1350, DARK);
  p.brand(c.range);
  const top = story ? 209 : 200, h = story ? 897 : 560, w = (WIDE - 16) / 2;
  if (c.photos) {
    c.photos.forEach((img, i) => {
      const x = PAD + i * (w + 16), k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
      p.ctx.save();
      p.ctx.beginPath();
      if (p.ctx.roundRect) p.ctx.roundRect(x, top, w, h, 30); else p.ctx.rect(x, top, w, h);
      p.ctx.clip();
      p.ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, top, w, h);
      p.ctx.restore();
      const label = i ? 'после' : 'до', lw = p.width(label, 29, 700) + 44;
      p.rect(x + 24, top + h - 74, lw, 52, '#161616', 26);
      p.text(label, x + 46, top + h - 38, {size: 29, weight: 700});
    });
  }
  const y = c.photos ? top + h + (story ? 58 : 48) : story ? 800 : 560;
  p.tiles(c.tiles, y, story ? 142 : 138, {value: story ? 58 : 52, label: 26, gap: 16});
  const note = story ? c.short : c.footer;
  p.wrap(note, 28, 400, WIDE).forEach((line, i) => p.text(line, PAD, (story ? 1822 : 1210) + i * 34, {size: 28, color: p.theme.dim}));
  return p.canvas;
}

// Отчёт тренеру: все упражнения дня, план и факт. Шаг строк сжимается, чтобы день помещался целиком.
function coachReport(c, story) {
  const H = story ? 1920 : 1350, p = pen(H, LIGHT);
  const color = {ok: LIGHT.good, dev: '#9a6700', nodata: LIGHT.mute, under: ACC, miss: ACC};
  p.brand(dayMonth(c.date));
  p.text('ОТЧЁТ ТРЕНЕРУ', PAD, story ? 270 : 232, {size: 31, weight: 700, color: ACC, space: 3});
  p.text(c.day, PAD, story ? 350 : 302, {size: story ? 64 : 52, weight: 800});
  p.text(c.summary, PAD, story ? 408 : 350, {size: 32, color: p.theme.mute});
  const top = story ? 450 : 382, bottom = H - (c.extra.length ? 170 : 120);
  const step = Math.min(story ? 140 : 120, (bottom - top) / Math.max(c.rows.length, 1)), k = Math.min(1, step / 112);
  c.rows.forEach((row, i) => {
    const y = top + i * step;
    p.rect(PAD, y, WIDE, 2, p.theme.line);
    p.text(row.mark, W - PAD, y + 52 * k, {size: 40 * k, weight: 800, color: color[row.st], align: 'right'});
    p.text(row.note ? `${row.name} (${row.note})` : row.name, PAD, y + 46 * k, {size: 34 * k, weight: 700, max: WIDE - 70});
    const w = p.text(`план ${row.plan}`, PAD, y + 90 * k, {size: 28 * k, color: p.theme.mute, max: WIDE * .42});
    p.text(row.done ? `факт ${row.fact}` : row.fact, PAD + w + 36, y + 90 * k, {size: 28 * k, weight: 700, max: WIDE - w - 36});
  });
  if (c.extra.length) p.text(`Сверх плана: ${c.extra.join(', ')}`, PAD, H - 120, {size: 28, color: p.theme.mute});
  signature(p, H - 60);
  return p.canvas;
}

const RENDER = {
  coach: {story: c => coachReport(c, true), post: c => coachReport(c, false)},
  workout: {story: workoutStory, post: workoutPost},
  record: {story: recordStory},
  records: {post: recordPost},
  sticker: {sticker},
  week: {story: weekStory, post: weekPost},
  program: {story: programStory, post: programPost},
  growth: {story: growthStory, post: growthPost},
  year: {story: c => year(c, true), post: c => year(c, false)},
  ba: {story: c => beforeAfter(c, true), post: c => beforeAfter(c, false)},
};
/** Ждёт не дольше ms: на загруженном телефоне браузер может задержать ответ, а картинка нужна всё равно. */
const within = (promise, ms) => Promise.race([promise, new Promise(done => setTimeout(done, ms))]);

/** PNG из холста. Если браузер не ответил за 2 секунды, картинка кодируется сразу. @param {HTMLCanvasElement} canvas @returns {Promise<Blob>} */
export async function canvasPng(canvas) {
  const blob = await within(new Promise(done => canvas.toBlob(done, 'image/png')), 2000);
  if (blob) return blob;
  const bytes = atob(canvas.toDataURL('image/png').split(',')[1]);
  return new Blob([Uint8Array.from(bytes, c => c.charCodeAt(0))], {type: 'image/png'});
}

export async function renderShare(kind, card, format) {
  await within(Promise.all([400, 700, 800].map(w => document.fonts?.load(font(30, w), 'Аa').catch(() => null))), 2000);
  return RENDER[kind][format](card);
}
