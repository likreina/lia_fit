import {test,expect,withToken} from '../fixtures.js';

for(const mode of ['incomplete','available']){
  test('optional profile sex · food diary target '+mode,async({page,repo})=>{
    const profile={onb:'2026-12-08',by:1990,h:165,w:60,act:1.375,goal:'keep',f:mode==='available'?'katch':'mifflin'};
    if(mode==='available')profile.bf=25;
    repo.data={workouts:[],food:[],water:{},body:[],muscles:{},machines:[],profile};
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
    await withToken(page);
    await page.goto('/app/#food');
    const summary=page.locator('#fsum'), target=summary.locator('.fkc .note'), formula=summary.locator('.fcalc');
    const expectEmptyTarget=async()=>{
      await expect(summary).toHaveAttribute('data-state','empty');
      await expect(summary.locator('.fleft')).toHaveText('За этот день нет записей о еде.');
      if(mode==='available'){
        await expect(target).toHaveText('из 1\u00a0845 ккал');
        await expect(formula).toContainText('Кэтч — Макардл');
      }else{
        await expect(target).toHaveCount(0);
        await expect(formula).toHaveCount(0);
      }
    };
    await expectEmptyTarget();
    const form=page.locator('#pform');
    await page.locator('#fgoal summary').click();
    await expect(form.locator('[data-sex][aria-pressed=true]')).toHaveCount(0);
    if(mode==='incomplete')await expect(page.locator('#presult')).toHaveText('Пол: Не указано');
    expect(repo.puts).toEqual([]);
    await form.locator('[type=submit]').click();
    await expect.poll(()=>repo.puts.length).toBeGreaterThan(0);
    expect(repo.data.profile).toMatchObject(profile);
    expect(repo.data.profile.sex).toBeUndefined();
    await page.reload();
    await expectEmptyTarget();
    if(mode==='incomplete'){
      await page.locator('#fgoal summary').click();
      await form.locator('[data-sex=m]').click();
      await form.locator('[type=submit]').click();
      await expect.poll(()=>repo.data.profile.sex).toBe('m');
      await expect(target).toHaveText('из 2\u00a0002 ккал');
      await expect(formula).toContainText('Миффлин — Сан Жеор');
    }
  });
}
