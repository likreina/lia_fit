// «Добавить своё»: название и разметка мышц — упражнение появляется в справочнике.
import {test,expect,withToken} from '../fixtures.js';

test('своё упражнение добавляется из справочника и сохраняется в разметке мышц',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#library');
  const dialog=page.locator('#ownv'), own=page.locator('.libown:visible');
  await own.click();
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.locator('#ownerr')).toHaveText('Напиши название упражнения');
  await dialog.locator('#ownn').fill('Тяга саней спиной вперёд');
  await dialog.locator('button[type=submit]').click();
  await expect(page.locator('#mv')).toBeVisible();
  await expect(page.locator('#mvt')).toContainText('Тяга саней спиной вперёд');
  // по названию подставлена обычная разметка мышц — её можно сохранить как есть или поправить
  await page.locator('#mform button[type=submit]').click();
  await expect(page.locator('#mv')).toBeHidden();
  await expect.poll(()=>repo.data.muscles?.['Тяга саней спиной вперёд']?.m).toBeTruthy();
  await page.locator('#lq').fill('Тяга саней');
  await expect(page.locator('#llist')).toContainText('Тяга саней спиной вперёд');
  await own.click();
  await dialog.locator('#ownn').fill('тяга саней спиной вперёд');
  await dialog.locator('button[type=submit]').click();
  await expect(dialog.locator('#ownerr')).toHaveText('Такое упражнение уже есть');
  expect(errors).toEqual([]);
});
