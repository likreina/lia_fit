import {test, expect, withToken} from '../fixtures.js';
import ExcelJS from 'exceljs';

const longName = 'Тяга верхнего блока параллельным хватом';
const variants = [[320,568,44],[390,844,44],[1280,800,38]];

async function fixture() {
  const book = new ExcelJS.Workbook();
  book.addWorksheet('Искусственная программа').addRows([
    ['День 1'], ['1','2','3','4'],
    ['Приседания','3x10','4x10','4x9','4x8'],
    ['Жим штанги лёжа','4x12','4x10','4x9','4x8'],
    [longName,'3x11','3x10','4x9','4x8'],
  ]);
  return {name:'qa-ux09-touch.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from(await book.xlsx.writeBuffer())};
}

const hit = el => {
  const r=el.getBoundingClientRect(), x=r.left + r.width/2;
  return {width:r.width,height:r.height,
    full:r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight,
    nearTop:document.elementFromPoint(x,r.top+3)===el,
    nearBottom:document.elementFromPoint(x,r.bottom-3)===el};
};

for (const [width,height,target] of variants) {
  test('UX-09 editable weeks: actual hit targets, keyboard reveal and Cancel · '+width, async ({page,repo}) => {
    await page.setViewportSize({width,height});
    repo.data.workouts=[];
    repo.data.profile={programs:[]};
    await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
    await withToken(page);
    await page.goto('/app/#program');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await expect(page.locator('#splash')).toBeHidden();
    const review=page.locator('#pgv');
    const [chooser]=await Promise.all([
      page.waitForEvent('filechooser'),
      page.locator('#pg_lbl').press('Enter'),
    ]);
    await chooser.setFiles(await fixture());
    await expect(review).toBeVisible();
    const group=review.locator('#pg_more');
    if(await group.getAttribute('open')===null) await group.locator('summary').first().press('Enter');
    await expect(group).toHaveAttribute('open','');
    await expect(review.locator('.pg_c:visible')).toHaveCount(12);

    const first=review.getByRole('textbox',{name:'Приседания, неделя 1',exact:true});
    const last=review.getByRole('textbox',{name:longName+', неделя 4',exact:true});
    await expect(first).toBeVisible();
    await expect(last).toBeVisible();
    await expect(first).toHaveValue('3×10');
    await expect(last).toHaveValue('4×8');

    // A real click near the lower edge exercises the extra tap area, not just the center.
    await first.click({position:{x:36,y:target-5}});
    await expect(first).toBeFocused();
    const firstProbe=await first.evaluate(hit);
    expect(firstProbe).toEqual({width:72,height:target,full:true,nearTop:true,nearBottom:true});

    // Traverse the same controls a keyboard user sees, without manually setting focus/scroll.
    for(let i=0; i<32 && !await last.evaluate(el=>el===document.activeElement); i++) await page.keyboard.press('Tab');
    await expect(last).toBeFocused();
    await expect.poll(()=>last.evaluate(hit)).toEqual({width:72,height:target,full:true,nearTop:true,nearBottom:true});
    const lastProbe=await last.evaluate(hit);
    await last.click({position:{x:36,y:target-5}});
    await expect(last).toBeFocused();
    await expect(review.locator('.pgsrc').filter({hasText:longName})).toBeVisible();
    const layout=await review.locator('.pgdlg').evaluate(el=>({
      page:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      dialog:el.scrollWidth-el.clientWidth,
    }));
    expect(layout.page).toBeLessThanOrEqual(1);
    if(width<=700) expect(layout.dialog).toBeLessThanOrEqual(1);
    console.log(`[${width}] first=${JSON.stringify(firstProbe)} last=${JSON.stringify(lastProbe)} overflow=${JSON.stringify(layout)}`);

    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('5×8');
    await expect(last).toHaveValue('5×8');
    await review.locator('#pg_cancel').click();
    // Editing the preview makes it a dirty form: cover both decisions before checking that nothing was saved.
    const leave=page.getByRole('dialog',{name:'Выйти без сохранения?'});
    await expect(leave).toBeVisible();
    await leave.getByRole('button',{name:'Остаться',exact:true}).click();
    await expect(leave).toBeHidden();
    await expect(last).toHaveValue('5×8');
    expect(repo.puts).toHaveLength(0);
    await review.locator('#pg_cancel').click();
    await expect(leave).toBeVisible();
    await leave.getByRole('button',{name:'Выйти',exact:true}).click();
    await expect(leave).toBeHidden();
    await expect(review).toBeHidden();
    expect(repo.puts).toHaveLength(0);
    expect(repo.data.profile.programs).toEqual([]);
    await expect(page.locator('#pg_lbl')).toBeFocused();
  });
}
