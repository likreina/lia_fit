// Рендерит PNG-иконки из SVG (нужен Playwright): node scripts/icons.cjs
const {chromium} = require('@playwright/test');
const {readFileSync} = require('node:fs');
const out = [
  // iOS сам скругляет иконку и показывает её квадратом в «Предложениях» Safari — углы должны быть залиты цветом, не тёмным фоном
  ['assets/icons/apple-touch-icon.svg', 'assets/icons/apple-touch-icon.png', 180, false],
  ['assets/icons/icon.svg', 'assets/icons/icon-192.png', 192, true],
  ['assets/icons/icon.svg', 'assets/icons/icon-512.png', 512, true],
  ['assets/icons/maskable.svg', 'assets/icons/maskable-512.png', 512, false],
];
(async () => {
  const b = await chromium.launch();
  for (const [src, dst, size, transparent] of out) {
    const p = await b.newPage({viewport: {width: size, height: size}});
    const svg = readFileSync(src, 'utf8');
    await p.setContent(`<style>html,body{margin:0;background:${transparent ? 'transparent' : '#0b0b0b'}}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await p.screenshot({path: dst, omitBackground: transparent});
    await p.close();
    console.log(dst);
  }
  await b.close();
})();
