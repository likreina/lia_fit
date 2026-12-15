import {test,expect,withToken} from '../fixtures.js';

const item=(ex,w)=>({ex,w,r:8,s:3});
const p=w=>item('Жим ногами 45°',w), s=w=>item('Присед в Смите',w);
const b=w=>item('Ягодичный мост',w), v=w=>item('Жим гантелей сидя',w);
const workouts=[
  {id:'first',date:'2026-12-01',gym:'Север',items:[p(50),s(80),b(40)]},
  {id:'repeat',date:'2026-12-03',gym:'Север',items:[b(40),v(10),v(10),v(10)]},
  {id:'middle',date:'2026-12-06',gym:'Север',items:[b(42)]},
  {id:'tie',date:'2026-12-10',gym:'Север',items:[p(60),b(44)]},
  {id:'latest',date:'2026-12-12',gym:'Север',items:[s(72)]},
  {id:'other',date:'2026-12-13',gym:'Юг',items:[v(30)]},
];
const order={
  growth:['leg_press','hip_thrust','squat','overhead_press'],
  latest:['squat','leg_press','hip_thrust','overhead_press'],
  alpha:['overhead_press','leg_press','squat','hip_thrust'],
  count:['hip_thrust','leg_press','squat','overhead_press'],
};
const cases=[
  [320, 'ru','dark',['Сортировка упражнений','По росту силы','По последней тренировке','По алфавиту','По числу тренировок']],
  [768, 'en','light',['Sort exercises','By strength change','By latest workout','Alphabetically','By workout count']],
  [1280,'de','dark',['Übungen sortieren','Nach Kraftentwicklung','Nach letzter Trainingseinheit','Alphabetisch','Nach Trainingsanzahl']],
];

for(const [width,lang,theme,names] of cases){
  test(`Strength sort follows period facts, unique workouts and stable ties · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    repo.data.workouts=structuredClone(workouts);
    repo.data.profile.acts=[];
    await withToken(page);
    await page.addInitScript(([lang,theme])=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/#growth?gym='+encodeURIComponent('Север'));
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const trigger=page.locator('#strengthSortControl button'), dialog=page.getByRole('dialog',{name:names[0]});
    const rows=page.locator('#list button.ex'), keys=()=>rows.evaluateAll(items=>items.map(item=>item.dataset.k));
    const address=()=>new URL(page.url()).hash;
    const original=address();
    await expect.poll(keys).toEqual(order.growth);
    await expect(trigger).toHaveText(names[1]);
    await trigger.press('Enter');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-strength-sort]')).toHaveText(names.slice(1));
    await expect(dialog.locator('[data-strength-sort=growth]')).toBeFocused();
    const rect=await dialog.boundingBox();
    expect(rect.width).toBeLessThanOrEqual(width);
    if(width===320)expect(Math.abs(rect.y+rect.height-800)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(address()).toBe(original);
    for(const [i,mode] of ['latest','alpha','count','growth'].entries()){
      await trigger.click();
      await expect(trigger).toHaveAttribute('aria-expanded','true');
      await dialog.locator('[data-strength-sort='+mode+']').click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveText(names[(i+1)%4+1]);
      await expect.poll(keys).toEqual(order[mode]);
      expect(address()).toBe(original);
    }
    await trigger.click();
    await expect(dialog.locator('[data-strength-sort=growth]')).toHaveAttribute('aria-pressed','true');
    await dialog.locator('[data-sort-cancel]').click();
    await expect(trigger).toBeFocused();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
