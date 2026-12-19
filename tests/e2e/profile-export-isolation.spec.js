import {readFileSync} from 'node:fs';
import {test,expect,openProfileActions,openProfileSwitcher} from './fixtures.js';

test('local profile backup exports only the selected synthetic diary',async({page,repo,errors})=>{
  await page.addInitScript(()=>{
    if(sessionStorage.getItem('isolation-fixture'))return;
    sessionStorage.setItem('isolation-fixture','1');
    const rows=id=>JSON.stringify([{id,date:'2026-12-01',items:[{ex:'Жим лёжа',s:1,r:8,w:20}]}]);
    localStorage.setItem('lia_profiles',JSON.stringify([{id:'p-fixture',name:'Локальный тестовый профиль'}]));
    localStorage.setItem('lia_fit_v1',rows('sentinel-main-workout'));
    localStorage.setItem('p-fixture:lia_fit_v1',rows('sentinel-custom-workout'));
    localStorage.setItem('lia_onb','later');
    localStorage.setItem('p-fixture:lia_onb','later');
  });
  await page.route("https://api.github.com/**",route=>route.abort());
  await page.goto('/app/#profile');
  const downloadBackup=async()=>{
    await openProfileActions(page);
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#bk').click()]);
    return readFileSync(await download.path(),'utf8');
  };
  const main=await downloadBackup();
  expect(JSON.parse(main).workouts.map(w=>w.id)).toEqual(['sentinel-main-workout']);
  expect(main).not.toContain('sentinel-custom-workout');
  await page.locator('#mnb').click();
  await openProfileSwitcher(page);
  await Promise.all([page.waitForEvent('load'),page.locator('#pfp .pfi',{hasText:'Локальный тестовый профиль'}).click()]);
  await expect(page.locator('#pfbtn')).toContainText('Локальный тестовый профиль');
  const custom=await downloadBackup();
  expect(JSON.parse(custom).workouts.map(w=>w.id)).toEqual(['sentinel-custom-workout']);
  expect(custom).not.toContain('sentinel-main-workout');
  expect(repo.puts).toHaveLength(0);
});
