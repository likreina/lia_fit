import {test, expect, openStrengthList} from './fixtures.js';

test.describe('техника упражнений', () => {
  test.beforeEach(async ({page})=>{
    // TEST builds namespace diary fixtures; never use a real sync key.
    await page.addInitScript(()=>{
      for(const prefix of ['', 't:']){
        localStorage.setItem(prefix+'lia_onb','later');
        localStorage.setItem(prefix+'lia_tok','qa-technique-token');
        localStorage.setItem(prefix+'lia_disc','1');
      }
    });
  });
  test('из справочника: подсказки, ошибки, мышцы на схеме, ссылка на YouTube', async ({page, repo, errors}) => {
    await page.goto('/app/#library');
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lq').fill('ягодичный мост');
    await page.locator('#llist [data-ltq="Ягодичный мост"]').click();
    await expect(page.locator('#tqv')).toBeVisible();
    await expect(page.locator('#tqvt')).toHaveText('Ягодичный мост');
    expect(await page.locator('#tqinfo .tqc li').count()).toBeGreaterThanOrEqual(3);
    expect(await page.locator('#tqinfo .tqm li').count()).toBeGreaterThanOrEqual(1);
    await expect(page.locator('#tqyt')).toHaveAttribute('href', /youtube\.com\/results\?search_query=/);
    await expect(page.locator('#tqyt')).toHaveAttribute('target', '_blank');
    await page.locator('#tqv').getByRole('tab',{name:'Мышцы',exact:true}).click();
    await expect(page.locator('#tqbody .bm.hot').first()).toBeVisible();
  });

  test('иллюстрация техники: есть у упражнения из набора, загружается; у остальных скрыта', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'}); // без плавной прокрутки: нажатие не «уезжает» с кнопки
    await page.goto('/app/#library');
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lq').fill('присед со штангой');
    await page.locator('#llist [data-ltq="Присед со штангой"]').click();
    const img = page.locator('#tqill img');
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('alt', /Присед со штангой/);
    await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBe(1448);
    const card = page.locator('#tqv');
    await card.getByRole('button', {name: 'Назад', exact: true}).click();
    await expect(card).toBeHidden();
    await expect(page.locator('#llist [data-ltq="Присед со штангой"]')).toBeFocused();
    await page.locator('#lq').fill('гакк');
    await page.locator('#llist [data-ltq="Гакк-присед"]').click();
    await expect(page.locator('#tqvt')).toHaveText('Гакк-присед');
    await expect(page.locator('#tqill')).toBeHidden();
  });

  test('своё видео техники сохраняется на устройстве и удаляется', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    await page.locator('#detail [data-tq]').click();
    await expect(page.locator('#tqv')).toBeVisible();
    await page.locator('#tq_f').setInputFiles({name: 'most.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2048, 1)});
    await expect(page.locator('#tqvideo video')).toHaveCount(1);
    await expect(page.locator('#tq_lbl')).toContainText('Заменить видео');
    expect(JSON.stringify(repo.puts)).not.toContain('mp4');
    await page.locator('#tq_del').click();
    await expect(page.locator('#tqvideo video')).toHaveCount(0);
  });
});
