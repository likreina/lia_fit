import {test, expect} from './fixtures.js';

test.describe('техника упражнений', () => {
  test('из справочника: подсказки, ошибки, мышцы на схеме, ссылка на YouTube', async ({page, repo, errors}) => {
    await page.goto('/app/#library');
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lq').fill('ягодичный мост');
    await page.locator('#llist [data-ltq="Ягодичный мост"]').click();
    await expect(page.locator('#tqv')).toBeVisible();
    await expect(page.locator('#tqvt')).toHaveText('Ягодичный мост');
    expect(await page.locator('#tqinfo .tqc li').count()).toBeGreaterThanOrEqual(3);
    expect(await page.locator('#tqinfo .tqm li').count()).toBeGreaterThanOrEqual(1);
    expect(await page.locator('#tqbody .bm.hot').count()).toBeGreaterThan(0);
    await expect(page.locator('#tqyt')).toHaveAttribute('href', /youtube\.com\/results\?search_query=/);
    await expect(page.locator('#tqyt')).toHaveAttribute('target', '_blank');
  });

  test('своё видео техники сохраняется на устройстве и удаляется', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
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
