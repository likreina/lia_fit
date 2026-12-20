import {test,expect,withToken,addBtn} from '../fixtures.js';

test('a stale ordinary form never overwrites, saves over, or discards a newer draft',async({page,repo,errors})=>{
  const path='/app/#journal';
  const other=await page.context().newPage(),otherWrites=[];
  await other.route('https://api.github.com/**',route=>{
    if(route.request().method()==='PUT'){
      otherWrites.push(route.request().url());
      return route.fulfill({status:409,json:{message:'unexpected other-tab write'}});
    }
    return route.fulfill({json:{content:Buffer.from(JSON.stringify(repo.data)).toString('base64'),sha:repo.sha}});
  });
  await withToken(page);
  await page.goto(path);
  await expect(page.locator('#splash')).toHaveCount(0);
  await addBtn(page).click();
  await expect(page.locator('#ov')).toBeVisible();
  await other.goto(path);
  await expect(other.locator('#splash')).toHaveCount(0);
  await addBtn(other).click();
  await expect(other.locator('#ov')).toBeVisible();

  const fill=async(tab,weight)=>{
    const row=tab.locator('#rows .row').first();
    await row.locator('.exs').selectOption({index:3});
    await row.locator('.fs').fill('2');
    await row.locator('.fr').fill('8');
    await row.locator('.fw').fill(weight);
    await row.locator('.fw').blur();
  };
  const raw=tab=>tab.evaluate(()=>localStorage.getItem('lia_draft'));
  await fill(other,'41');
  const newer=await raw(other);
  expect(JSON.parse(newer).rows[0].w).toBe('41');
  await fill(page,'29');
  expect(await raw(page)).toBe(newer);
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ferr')).toContainText('Черновик изменился в другой вкладке');
  expect(await raw(page)).toBe(newer);
  await page.locator('#cancel').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave [value=leave]').click();
  await expect(page.locator('#ov')).toBeHidden();
  expect(await raw(other)).toBe(newer);

  await other.reload();
  await expect(other.locator('#splash')).toHaveCount(0);
  await expect(other.locator('#ov')).toBeVisible();
  await expect(other.locator('#rows .fw').first()).toHaveValue('41');
  expect(repo.puts).toHaveLength(0);
  expect(otherWrites).toHaveLength(0);
  expect(errors).toEqual([]);
  await other.close();
});
