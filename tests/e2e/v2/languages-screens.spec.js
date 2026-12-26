import {test, expect} from '@playwright/test';

// Разделы дневника на en и de: без русских остатков в тексте, подписи переключателей помещаются в свои кнопки.
const TABS = ['progress', 'journal', 'program', 'library', 'growth', 'muscles', 'recovery', 'body', 'steps', 'food', 'profile', 'health', 'supps', 'cycle'];

for (const lang of ['en', 'de']) {
  test(`${lang}: разделы переведены целиком, подписи периодов не наезжают`, async ({page}) => {
    await page.addInitScript(l => { localStorage.setItem('lia_lang', l); localStorage.setItem('lia_disc', '1'); }, lang);
    for (const tab of TABS) {
      await page.goto(`/app/?demo#${tab}`);
      await expect(page.locator('html')).toHaveAttribute('data-tab', tab);
      await expect.poll(() => page.evaluate(() => {
        const out = [], walk = document.createTreeWalker(document.querySelector('#appView'), NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const el = walk.currentNode.parentElement;
          if (/[а-яё]{2}/i.test(walk.currentNode.data) && el.checkVisibility() && !el.closest('[lang=ru]')) out.push(walk.currentNode.data.trim().slice(0, 80));
          if (/\S· /.test(walk.currentNode.data) && el.checkVisibility()) out.push(`нет пробела перед «·»: ${walk.currentNode.data.trim().slice(0, 80)}`);
        }
        for (const button of document.querySelectorAll('#appView .seg > *')) {
          if (button.checkVisibility() && button.scrollWidth > button.clientWidth + 1) out.push(`не помещается: ${button.textContent}`);
        }
        return out;
      }), {message: `${lang}: ${tab}`}).toEqual([]);
    }
  });
}
