import {test,expect} from '@playwright/test';

test('UX-22 · local first run can skip, act in the empty journal and return to the questionnaire',async({page})=>{
  const writes=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  await page.route('https://fonts.gstatic.com/**',r=>r.abort());
  await page.route('https://api.github.com/**',r=>{
    if(r.request().method()!=='GET'){writes.push(r.request().method());return r.abort();}
    const content=Buffer.from(JSON.stringify({workouts:[],body:[],profile:{}})).toString('base64');
    return r.fulfill({json:{content,sha:'synthetic-empty-first-run'}});
  });
  await page.addInitScript(()=>localStorage.setItem('lia_lang','ru'));
  await page.goto('/app/#journal');
  const onboarding=page.getByRole('dialog',{name:'Давай познакомимся'});
  await expect(onboarding).toBeVisible();
  await onboarding.getByRole('button',{name:'Позже',exact:true}).click();
  await expect(onboarding).toBeHidden();
  const start=page.locator('#wk .journal-empty').getByRole('button',{name:'Загрузить из файла или текста',exact:true});
  await expect(start).toBeVisible();
  await start.click();
  await expect(page.locator('#djv')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();
  await page.reload();
  await expect(start).toBeVisible();
  await expect(onboarding).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('lia_onb'))).toBe('later');

  await page.goto('/app/#profile');
  await page.getByRole('button',{name:'Заполнить анкету',exact:true}).click();
  await expect(onboarding).toBeVisible();
  await expect(onboarding.locator('#onb_s2')).toBeVisible();
  expect(writes).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('UX-22 · choosing a sport is sufficient without entering personal measurements',async({page})=>{
  let diary={workouts:[],body:[],profile:{}}, sha='synthetic-empty';
  await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  await page.route('https://fonts.gstatic.com/**',r=>r.abort());
  await page.route('https://api.github.com/**',r=>{
    if(r.request().method()==='PUT'){
      diary=JSON.parse(Buffer.from(r.request().postDataJSON().content,'base64').toString());
      sha='synthetic-saved';
      return r.fulfill({json:{content:{sha}}});
    }
    return r.fulfill({json:{content:Buffer.from(JSON.stringify(diary)).toString('base64'),sha}});
  });
  await page.addInitScript(()=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_tok','synthetic-onboard-token');
  });
  await page.goto('/app/');
  const onboarding=page.getByRole('dialog',{name:'Давай познакомимся'});
  await expect(onboarding).toBeVisible();
  await onboarding.locator('[data-osp=run]').click();
  await onboarding.locator('#onb_next').click();
  await expect(onboarding.locator('#onb_sex [aria-pressed=true]')).toHaveCount(0);
  await onboarding.locator('#onb_ok').check();
  await onboarding.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(onboarding).toBeHidden();
  await expect.poll(()=>diary.profile.onb).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(diary.profile.sports).toContainEqual(expect.objectContaining({id:'run'}));
  for(const k of ['sex','h','by'])expect(diary.profile[k]).toBeUndefined();
  expect(diary.body).toEqual([]);
});
