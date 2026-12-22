import {test,expect,withToken} from '../fixtures.js';

test('SP-14: searchable swim technique and source are reachable from the existing reference',async({page,repo,errors})=>{
  repo.data.profile.onb="2026-12-10";
  await withToken(page);
  await page.goto('/app/#library');
  await page.locator('[data-lsp=sp]').click();
  const reference=page.locator('#swim_reference');
  await reference.locator('summary').click();
  const search=reference.getByRole('searchbox');
  await search.fill('backstroke');
  await expect(reference.locator('article')).toHaveCount(1);
  const card=reference.locator('article');
  await expect(card.locator('h4')).toHaveText('Кроль на спине');
  await expect(card).toContainText('Держи тело вытянутым');
  await expect(card.getByRole('link')).toHaveAttribute('href','https://www.swimming.org/justswim/getting-backstroke-right/');
  await search.fill('прыжки');
  await expect(reference.getByRole('status')).toContainText('Техника по этому запросу не найдена');
  await search.fill('кроль');
  await expect(reference.locator('article')).toHaveCount(2);
});
