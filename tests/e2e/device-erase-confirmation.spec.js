import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
const origin='https://q16-confirmation.test';
const sources=new Map([
  ['/sheet.css','../../assets/css/v2/device-erase-sheet.css'],
  ['/v2/dialog.js','../../assets/js/v2/device-erase-dialog.js'],
  ['/device-erase-journal.js','../../assets/js/device-erase-journal.js']
]);
for(const pack of [
  {language:'ru',word:'УДАЛИТЬ',remove:'Удалить с устройства',skip:'Продолжить без копии',accept:'Понимаю, что неотправленные изменения будут удалены'},
  {language:'de',word:'LÖSCHEN',remove:'Von diesem Gerät löschen',skip:'Ohne Sicherung fortfahren',accept:'Ich verstehe, dass nicht synchronisierte Änderungen gelöscht werden'}
]){
  test('Q16 requires distinct choices in the narrow confirmation sheet · '+pack.language,async({page})=>{
    await page.setViewportSize({width:320,height:568});
    const outbound=[];
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin){outbound.push(url.origin);return route.abort();}
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/sheet.css"><button id="open">Open</button>'});
      if(!sources.has(url.pathname))return route.abort();
      return route.fulfill({contentType:url.pathname.endsWith('.css')?'text/css':'text/javascript',
        body:await readFile(new URL(sources.get(url.pathname),import.meta.url),'utf8')});
    });
    await page.goto(origin);
    const received=await page.evaluate(async locale=>{
      const {bindDeviceEraseDialog}=await import('/v2/dialog.js');
      window.q16Calls=[];
      const opener=document.querySelector('#open');
      bindDeviceEraseDialog({locale:()=>locale,downloadBackup:()=>false,
        erase:(scope,choices)=>{window.q16Calls.push({scope,choices});return true;}})({
        opener,scope:'p-chosen',diaryName:'Chosen fixture',hasPending:true
      });
      return document.querySelector('dialog').scrollWidth-document.querySelector('dialog').clientWidth;
    },pack.language);
    expect(received).toBeLessThanOrEqual(1);
    const action=page.getByRole('button',{name:pack.remove,exact:true});
    const text=page.getByRole('textbox');
    const skip=page.getByRole('checkbox',{name:pack.skip,exact:true});
    const accept=page.getByRole('checkbox',{name:pack.accept,exact:true});
    await text.fill(pack.word);
    await text.press('Enter');
    await expect(action).toBeDisabled();
    await skip.check();
    await expect(action).toBeDisabled();
    await accept.check();
    await expect(action).toBeEnabled();
    expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await action.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#open')).toBeFocused();
    expect(await page.evaluate(()=>window.q16Calls)).toEqual([{
      scope:'p-chosen',choices:{typed:pack.word,locale:pack.language,backup:{choice:'skip',explicitSkip:true},acceptedPending:true}
    }]);
    expect(outbound).toEqual([]);
  });
}
