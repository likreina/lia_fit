import {test,expect} from '../fixtures.js';

async function afterStartup(page) {
  // Translation can hide the document while the initial notice is still absent.
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html.boot')).toHaveCount(0);
}

async function setup(page,width,height,lang='ru') {
  await page.setViewportSize({width,height});
  if(lang!=='ru') await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
  await page.goto('/app/#library');
  await afterStartup(page);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  const notice=page.locator('#discb');
  await expect(notice).toBeVisible();
  const search=page.locator('#lq');
  await search.fill('ягодичный мост');
  const opener=page.locator('#llist [data-ltq="Ягодичный мост"]:visible').first();
  await opener.click();
  const pane=page.locator('#tqv');
  await expect(pane).toBeVisible();
  await expect(pane.locator('#tqvt')).toBeFocused();
  await expect(pane.locator('#tqill')).toBeVisible();
  return {notice,pane,opener,search};
}

for(const [width,height,lang] of [[1280,800,'ru'],[1024,768,'de'],[1920,1080,'ru']]) {
  test('UX-02 split Exercise · unacknowledged notice is usable beside the card · '+width+' '+lang,
    async({page,repo,errors})=>{
      const {notice,pane,opener,search}=await setup(page,width,height,lang);
      await expect(pane).toHaveAttribute('aria-modal','false');
      await notice.scrollIntoViewIfNeeded();
      const geometry=await notice.evaluate(el=>{
        const pane=document.querySelector('#tqv'), n=el.getBoundingClientRect();
        const p=pane.getBoundingClientRect(), dir=getComputedStyle(el).direction;
        const lane=dir==='rtl'?n.left>=p.right-1:n.right<=p.left+1;
        const controls=[...el.querySelectorAll('button')].map(btn=>{
          const r=btn.getBoundingClientRect();
          const hit=[.15,.5,.85].every(x=>[.25,.5,.75].every(y=>{
            const target=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y);
            return !!target&&btn.contains(target);
          }));
          return {id:btn.id||btn.dataset.help,hit};
        });
        return {lane,notice:[n.left,n.right],pane:[p.left,p.right],controls};
      });
      expect(geometry.controls.map(c=>c.id)).toEqual(['terms','discok']);
      expect(geometry.lane,JSON.stringify(geometry)).toBe(true);
      expect(geometry.controls.every(c=>c.hit),JSON.stringify(geometry)).toBe(true);

      await notice.locator('[data-help="terms"]').click();
      const help=page.locator('#helpv');
      await expect(help).toBeVisible();
      await help.locator('button.x[data-close]').click();
      await expect(help).toBeHidden();
      await expect(pane).toBeVisible();
      await expect(pane.locator('#tqill')).toBeVisible();

      await notice.locator('#discok').click();
      await expect(notice).toBeHidden();
      await expect(pane).toBeVisible();
      await pane.locator('.exercise-detail-back').click();
      await expect(pane).toBeHidden();
      await expect(search).toHaveValue('ягодичный мост');
      await expect(opener).toBeFocused();
      await page.reload();
      await afterStartup(page);
      await expect(notice).toBeHidden();
      expect(repo.puts).toEqual([]);
    });
}

test('UX-02 narrow Exercise · modal deliberately makes an unacknowledged notice inert',
  async({page,repo,errors})=>{
    const {notice,pane,opener}=await setup(page,390,844);
    await expect(pane).toHaveAttribute('aria-modal','true');
    expect(await notice.evaluate(el=>!!el.closest('[inert]'))).toBe(true);
    await pane.locator('.exercise-detail-back').click();
    await expect(pane).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(notice).toBeVisible();
    expect(await notice.evaluate(el=>!!el.closest('[inert]'))).toBe(false);
    expect(repo.puts).toEqual([]);
  });
