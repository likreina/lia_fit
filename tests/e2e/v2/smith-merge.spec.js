import {test,expect,withToken} from '../fixtures.js';

const OLD='Присед в Смите глубокий', NEW='Присед в Смите';

test('Сегодня предлагает переписать старое название приседа: предпросмотр, запись, отмена',async({page,repo,errors})=>{
  repo.data.workouts=[{id:'qa-smith',date:'2026-12-10',gym:'A',items:[{ex:OLD,s:3,r:10,w:20}]}];
  await withToken(page);
  await page.goto('/app/#progress');
  await page.locator('[data-qa="smith-merge"]').click();
  await page.getByRole('button',{name:'Переписать',exact:true}).click();
  await expect.poll(()=>repo.data.workouts[0].items[0].ex).toBe(NEW);
  expect(repo.data.workouts[0].items[0].rom).toBe('deep');
  await expect(page.locator('[data-qa="smith-merge"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Вернуть'}).click();
  await expect.poll(()=>repo.data.workouts[0].items[0].ex).toBe(OLD);
  expect(errors).toEqual([]);
});

test('Активная тренировка: отметка «Резинка на ногах» у приседа',async({page,repo,errors})=>{
  repo.data.workouts=[];
  await withToken(page);
  await page.addInitScript(ex=>{
    const ts=Date.now();
    localStorage.setItem('lia_live',JSON.stringify({ts,cur:{v:2,t0:ts-60_000,gym:'A',list:[{ex,sets:[{w:'',r:'',k:'n',done:false}]}]},drafts:[]}));
  },NEW);
  await page.goto('/app/#progress');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const chip=page.locator('[data-band="legs"]:visible');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:`test-results/band-${test.info().project.name}.png`});
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed','false');
  expect(errors).toEqual([]);
});
