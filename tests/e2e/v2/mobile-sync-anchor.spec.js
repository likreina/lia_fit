import {test, expect, withToken} from '../fixtures.js';

for (const [width,anchoring] of [[320,true],[390,true],[390,false]]) {
  test(`mobile sync completion preserves an in-progress sport goal press at ${width}px${anchoring?'':' without native scroll anchoring'}`, async ({page, repo, errors}) => {
    await page.setViewportSize({width,height:width===320?568:844});
    // Как в Safari: без встроенной привязки прокрутки всё держит код приложения
    if (!anchoring) await page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend','<style>*{overflow-anchor:none!important}</style>')));
    const run = {id:'run',freq:2,exp:'',coach:false};
    repo.data.profile = {wgoal:3,pseed:2,sex:'f',sports:[run]};
    await withToken(page);
    await page.goto('/app/#profile');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
    const status = page.locator('#st');
    await expect(status).toHaveAttribute('data-sync','synced');
    await expect(status).toBeHidden();

    let release, started;
    const gate = new Promise(resolve => {release=resolve;});
    const intercepted = new Promise(resolve => {started=resolve;});
    let held = false;
    await page.route('https://api.github.com/**', async route => {
      if (!held && route.request().method() === 'PUT') {
        held = true;
        started();
        await gate;
      }
      await route.fallback(); // Hand off to the existing in-memory fixture only.
    });

    let down = false;
    try {
      await page.locator('.pfsp[data-sp="run"] summary').click();
      await page.locator('[data-spf="run"][data-v="3"]').click();
      await intercepted;
      await expect(status).toHaveAttribute('data-sync','pending');
      await expect(status).toBeVisible();
      const form = page.locator('[data-spgoal="run"]');
      await form.locator('[data-gm]').fill('5');
      await form.locator('[data-gs]').fill('25:00');
      const save = form.getByRole('button',{name:'Сохранить цель'});
      await save.scrollIntoViewIfNeeded();
      const geometry = () => save.evaluate(btn => {
        const r=btn.getBoundingClientRect(), p=document.querySelector('#appView').getBoundingClientRect();
        const x=r.x+r.width/2,y=r.y+r.height/2;
        return {x,y,scroll:document.querySelector('#appView').scrollTop,
          alertBottom:document.querySelector('#shellAlerts').getBoundingClientRect().bottom,
          portTop:p.top, hit:btn.contains(document.elementFromPoint(x,y))};
      });
      const before = await geometry();
      expect(before.alertBottom).toBeLessThanOrEqual(before.portTop);
      expect(before.hit).toBe(true);
      await page.mouse.move(before.x,before.y);
      await page.mouse.down();
      down = true;
      release();
      await expect(status).toHaveAttribute('data-sync','synced');
      await expect(status).toBeHidden();
      const whileDown = await geometry();
      // The only completed remote operation was changing the frequency, not the draft in the form.
      expect(repo.puts).toHaveLength(1);
      expect(repo.data.profile.sports[0]).toMatchObject({id:'run',freq:3});
      expect(repo.data.profile.sports[0]).not.toHaveProperty('goal');
      expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_pend')||'[]'))).toEqual([]);
      await expect(form.locator('[data-gm]')).toHaveValue('5');
      await expect(form.locator('[data-gs]')).toHaveValue('25:00');
      await page.mouse.up();
      down = false;
      await expect.poll(() => repo.data.profile.sports[0]?.goal, {
        message:`actual click at y=${before.y} (Save moved by ${whileDown.y-before.y} CSS px)`,
      }).toBe('5 км за 25:00');
      expect(Math.abs(whileDown.y-before.y)).toBeLessThanOrEqual(1);
      expect(repo.puts).toHaveLength(2);
      await expect(page.locator('.pfsp[data-sp="run"] summary')).toContainText('5 км за 25:00');
      await page.reload();
      await expect(page.locator('.pfsp[data-sp="run"] summary')).toContainText('5 км за 25:00');
      expect(repo.puts).toHaveLength(2);
    } finally {
      release();
      if (down) await page.mouse.up();
    }
  });
}

for (const [width,height] of [[810,1080],[1280,800]]) {
  test(`window-scrolling profile saves the frequency pressed while sync settles at ${width}px`, async ({page, repo, errors}) => {
    await page.setViewportSize({width,height});
    repo.data.profile = {wgoal:3,pseed:2,sex:'f',sports:[{id:'run',freq:2}]};
    await withToken(page);
    await page.goto('/app/#profile');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
    const status=page.locator('#st');
    await expect(status).toHaveAttribute('data-sync','synced');

    let release, started, held=false;
    const gate=new Promise(resolve=>{release=resolve;});
    const intercepted=new Promise(resolve=>{started=resolve;});
    await page.route('https://api.github.com/**',async route=>{
      if (!held&&route.request().method()==='PUT') {
        held=true;
        started();
        await gate;
      }
      await route.fallback();
    });

    let down=false;
    try {
      await page.locator('.pfadd > summary').click();
      await page.locator('[data-spt="swim"]').click();
      await intercepted;
      await expect(status).toHaveAttribute('data-sync','pending');
      await page.locator('.pfsp[data-sp="run"] summary').click();
      const frequency=page.locator('[data-spf="run"][data-v="3"]');
      await expect(frequency).toHaveAttribute('aria-pressed','false');
      await frequency.scrollIntoViewIfNeeded();
      const geometry=()=>frequency.evaluate(button=>{
        const r=button.getBoundingClientRect();
        const x=r.x+r.width/2,y=r.y+r.height/2;
        return {x,y,hit:button.contains(document.elementFromPoint(x,y)),windowScroll:window.scrollY,
          internalScroll:document.querySelector('#appView').scrollTop,
          alertsBottom:document.querySelector('#shellAlerts').getBoundingClientRect().bottom};
      });
      const before=await geometry();
      expect(before.windowScroll).toBeGreaterThan(0);
      expect(before.internalScroll).toBe(0);
      expect(before.alertsBottom).toBeLessThanOrEqual(0);
      expect(before.hit).toBe(true);
      await page.mouse.move(before.x,before.y);
      await page.mouse.down();
      down=true;
      release();
      await expect(status).toHaveAttribute('data-sync','synced');
      const whileDown=await geometry();
      expect(repo.puts).toHaveLength(1);
      expect(repo.data.profile.sports.find(s=>s.id==='run').freq).toBe(2);
      expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_pend')||'[]'))).toEqual([]);
      await page.mouse.up();
      down=false;
      await expect.poll(()=>repo.data.profile.sports.find(s=>s.id==='run')?.freq,{
        message:`real frequency click at y=${before.y} (chip moved by ${whileDown.y-before.y} CSS px)`,
      }).toBe(3);
      expect(Math.abs(whileDown.y-before.y)).toBeLessThanOrEqual(1);
      expect(repo.puts).toHaveLength(2);
      await expect(frequency).toHaveAttribute('aria-pressed','true');
      const form=page.locator('[data-spgoal="run"]');
      await form.locator('[data-gm]').fill('5');
      await form.locator('[data-gs]').fill('25:00');
      await form.getByRole('button',{name:'Сохранить цель'}).click();
      await expect.poll(()=>repo.data.profile.sports.find(s=>s.id==='run')).toMatchObject({freq:3,goal:'5 км за 25:00'});
      expect(repo.puts).toHaveLength(3);
      await page.reload();
      await expect(page.locator('.pfsp[data-sp="run"] summary')).toContainText('3 раза в неделю');
      await expect(page.locator('.pfsp[data-sp="run"] summary')).toContainText('5 км за 25:00');
      expect(repo.puts).toHaveLength(3);
    } finally {
      release();
      if(down) await page.mouse.up();
    }
  });
}
