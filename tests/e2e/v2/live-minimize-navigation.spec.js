import {test,expect,withToken} from '../fixtures.js';

test('UX-02 · a new Journal link wins over delayed Live minimize history',async({page,repo})=>{
  await withToken(page);
  await page.addInitScript(()=>{
    localStorage.setItem('lia_onb','later');
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur:{t0:Date.now(),gym:'Synthetic A',
      list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]},drafts:[]}));
    // Delay only the first explicit minimize traversal until the newer link is rendered.
    const native=history.back.bind(history);
    let armed=true;
    history.back=()=>{
      if(!armed||history.state?.ov!=='lv'){native();return;}
      armed=false;
      document.documentElement.dataset.liveBackQueued='yes';
      window.addEventListener('strebivo:test-release-back',native,{once:true});
    };
    window.addEventListener('popstate',event=>{
      if(!armed&&event.state?.ov==='lv')document.documentElement.dataset.liveBackDelivered='yes';
    },true);
  });
  await page.goto('/app/#program');
  const live=page.locator('#lv'),mini=page.locator('#lvmini'),html=page.locator('html');
  await mini.click();
  await expect(live).toBeVisible();
  await live.locator('#lv_min').click();
  await expect(html).toHaveAttribute('data-live-back-queued','yes');
  await page.goto('/app/#journal');
  await expect(page.locator('#tab-journal')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('strebivo:test-release-back')));
  await expect(html).toHaveAttribute('data-live-back-delivered','yes');
  await expect(page).toHaveURL(/#journal$/);
  await expect(page.locator('#tab-journal')).toBeVisible();
  await expect(mini).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#program$/);
  await expect(page.locator('#tab-program')).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/#journal$/);
  await expect(page.locator('#tab-journal')).toBeVisible();
  await mini.click();
  await expect(live.locator('[data-f="w"]').first()).toHaveValue('40');
  await expect(live.locator('.lvok').first()).toHaveAttribute('aria-pressed','true');
  await page.goBack();
  await expect(page).toHaveURL(/#journal$/);
  await expect(live).toBeHidden();
  await expect(mini).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});
