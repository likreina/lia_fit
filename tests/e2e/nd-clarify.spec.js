// П-10 · Групповое уточнение числа гантелей: предпросмотр с конкретными записями, одна операция, безопасная отмена.
// Данные выдуманные.
import {test, expect, withToken, openStrengthList} from './fixtures.js';

const ex = 'Болгарские выпады';
const rows = [
  {id: 'n1', date: '2026-10-01', gym: 'A', items: [{ex, wt: 'arm', w: 5, r: 8, s: 3}]},
  {id: 'n2', date: '2026-10-08', gym: 'A', items: [{ex, wt: 'arm', w: 6, r: 8, s: 3}]},
  {id: 'n3', date: '2026-10-15', gym: 'A', items: [{ex, wt: 'arm', w: 6, r: 8, s: 3, nd: 1}]},
];

test('П-10 · «Все — две гантели»: предпросмотр называет записи, «Отмена» ничего не пишет, «Применить» — одна запись в облако, «Вернуть» откатывает', async ({page, repo, errors}) => {
  repo.data.workouts = structuredClone(rows);
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await openStrengthList(page);
  await page.locator('#list .ex', {hasText: ex}).first().click();
  const puts = repo.puts.length;
  await page.locator('#detail [data-ndall="2"]').click();
  const dlg = page.locator('#fixv');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('#fixl tbody tr')).toHaveCount(2);
  await page.locator('#fixno').click();
  await expect(dlg).toBeHidden();
  expect(repo.puts.length).toBe(puts);
  await page.locator('#detail [data-ndall="2"]').click();
  await page.locator('#fixok').click();
  await expect.poll(() => repo.data.workouts.map(w => w.items[0].nd ?? null)).toEqual([2, 2, 1]);
  expect(repo.puts.length).toBe(puts + 1);
  await page.locator('.msg button', {hasText: 'Вернуть'}).click();
  await expect.poll(() => repo.data.workouts.map(w => w.items[0].nd ?? null)).toEqual([null, null, 1]);
});


test('уточнение одной старой записи не угадывает число гантелей и не меняет другие записи', async ({page, repo}) => {
  const data=structuredClone(rows);
  delete data[0].items[0].wt;
  data[0].items[0].extra={keep:true};
  repo.data.workouts=data;
  await withToken(page);
  await page.goto('/app/#growth');
  await openStrengthList(page);
  await page.locator('#list .ex', {hasText: ex}).first().click();
  await page.locator('#detail [data-ie="n1"]').click();
  const edit=page.locator('#iev');
  await expect(edit.locator('#ie_nd [aria-pressed=true]')).toHaveCount(0);
  await edit.locator('[data-ind="2"]').click();
  await edit.locator('#ie_cancel').click();
  expect(repo.puts).toHaveLength(0);
  await page.locator('#detail [data-ie="n1"]').click();
  await edit.locator('[data-ind="1"]').click();
  await edit.locator('button[type="submit"]').click();
  await expect.poll(() => repo.data.workouts.find(w=>w.id==='n1')?.items[0]).toMatchObject({nd:1,w:5,extra:{keep:true}});
  expect(repo.data.workouts.find(w=>w.id==='n2').items[0].nd).toBeUndefined();
  expect(repo.data.workouts.find(w=>w.id==='n3').items[0].nd).toBe(1);
  expect(repo.puts).toHaveLength(1);
});

test('из тоннажа открываются только неуточнённые записи периода; сохраняется одна выбранная', async ({page, repo}) => {
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00+03:00'));
  repo.data.workouts = [
    {id:'qa-count-a',date:'2026-12-16',gym:'A',items:[{ex,wt:'arm',w:5,r:12,s:3,qaUnknown:{keep:true}}]},
    {id:'qa-count-b',date:'2026-12-15',gym:'A',items:[{ex,wt:'arm',w:6,r:12,s:3}]},
    {id:'qa-count-known',date:'2026-12-14',gym:'A',items:[{ex,wt:'arm',nd:1,w:15,r:12,s:3}]},
    {id:'qa-count-old',date:'2026-11-12',gym:'A',items:[{ex,wt:'arm',w:6,r:12,s:3}]},
  ];
  await withToken(page);
  await page.goto('/app/#sports');
  const ton=page.locator('#tonReview');
  await expect(page.locator('#overview-analytics .spall')).toContainText('Вне тоннажа · 2 зап.');
  await ton.getByText('Уточнить записи',{exact:true}).click();
  await expect(ton.locator('[data-ie]')).toHaveCount(2);
  const one=ton.locator('[data-ie=qa-count-a]');
  await one.click();
  const edit=page.locator('#iev');
  await expect(edit.locator('#ie_nd [aria-pressed=true]')).toHaveCount(0);
  await edit.locator('#ie_cancel').click();
  expect(repo.puts).toHaveLength(0);
  await one.click();
  await edit.locator('[data-ind="2"]').click();
  await edit.locator('button[type="submit"]').click();
  await expect.poll(()=>repo.data.workouts.find(w=>w.id==='qa-count-a')?.items[0]).toMatchObject({nd:2,w:5,qaUnknown:{keep:true}});
  await expect(ton.locator('[data-ie]')).toHaveCount(1);
  await expect(ton.locator('[data-ie=qa-count-b]')).toBeVisible();
  expect(repo.data.workouts.find(w=>w.id==='qa-count-b').items[0].nd).toBeUndefined();
  expect(repo.puts).toHaveLength(1);
});

test('Сегодня собирает уточнения за всю историю, журнал открывает точную строку', async ({page,repo})=>{
  repo.data.workouts=[
    {id:'qa-need-old',date:'2026-10-08',gym:'A',items:[
      {ex:'Упражнение без вопроса',s:3,w:6,r:10},
      {ex,wt:'arm',s:4,w:5,r:12,keep:{safe:true}},
      {ex,wt:'arm',nd:2,s:4,w:5,r:12},
    ]},
    {id:'qa-need-gym',date:'2026-10-01',gym:'Зал 1',items:[{ex:'Молитва на пресс',s:2,w:10,r:10}]},
  ];
  await withToken(page);
  await page.goto('/app/#progress');
  const list=page.locator('#todayClarify');
  await expect(list).toBeVisible();
  await list.locator('[data-history=open]').click();
  const review=page.locator('#historyReview');
  await review.locator('[data-history=group]').click();
  await review.locator('#historyReviewExclusions summary').click();
  await expect(review.locator('[data-ie]')).toHaveCount(1);
  await expect(review.locator('[data-ie]')).toHaveAttribute('data-ii','1');
  await review.locator('[data-history=close]').click();
  await list.getByRole('button',{name:/Проверить старые записи/}).click();
  await expect(page.locator('#fixv')).toBeVisible();
  await page.locator('#fixno').click();
  expect(repo.puts).toHaveLength(0);

  await page.goto('/app/#journal');
  await page.locator('#wk [data-card=qa-need-old]').click();
  const action=page.locator('#workoutCard').getByRole('button',{name:'Указать число гантелей',exact:true});
  await expect(action).toHaveAttribute('data-ii','1');
  await action.click();
  const edit=page.locator('#iev');
  await expect(edit.locator('#ie_nd [aria-pressed=true]')).toHaveCount(0);
  await edit.locator('[data-ind="1"]').click();
  await edit.locator('button[type="submit"]').click();
  await expect.poll(()=>repo.data.workouts.find(w=>w.id==='qa-need-old').items[1]).toMatchObject({nd:1,w:5,keep:{safe:true}});
  expect(repo.data.workouts.find(w=>w.id==='qa-need-old').items[2].nd).toBe(2);
  expect(repo.puts).toHaveLength(1);
  await page.goto('/app/#progress');
  await expect(page.locator('#todayClarify [data-ie]')).toHaveCount(0);
  await expect(page.locator('#todayClarify')).toBeVisible();
});

for (const item of [
  {ex:'Болгарские выпады',s:2,w:10,r:8},
  {ex:'Жим гантелей лёжа',wt:'arm',sets:[{w:14,r:10}]},
]) test('A1 × Dot · уточнение без автозаписи · '+item.ex, async ({page,repo,errors})=>{
  const before=[{id:'qa-nd',date:'2026-10-01',gym:'A',items:[{iid:'qa-row',...item}]}];
  repo.data.workouts=structuredClone(before);
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const n=repo.puts.length;
  await openStrengthList(page);
  await page.locator('#list .ex',{hasText:item.ex}).first().click();
  for(const nd of [1,2])await expect(page.locator('#detail [data-ndall="'+nd+'"]')).toBeVisible();
  expect(repo.data.workouts).toEqual(before);
  expect(repo.puts).toHaveLength(n);
  expect(errors).toEqual([]);
});
