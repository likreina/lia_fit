import {test,expect} from './fixtures.js';

test('«Техника»: предупреждение по здоровью показывается только при выбранной особенности',async({page,repo,errors})=>{
  const open=async()=>{
    await page.goto('/app/?demo#library');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await page.locator('#lq').fill('Присед со штангой');
    await page.getByRole('button',{name:/Техника/}).first().click();
    await expect(page.locator('#tqv')).toBeVisible();
  };
  await open();
  await expect(page.locator('#tqinfo .risknote, #tqinfo .risk')).toHaveCount(0);
  await page.evaluate(()=>localStorage.setItem('lia_health',JSON.stringify({ids:['scoliosis'],other:''})));
  await open();
  await expect(page.locator('#tqinfo')).toContainText('Сколиоз');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});
