import {test,expect,withToken} from '../fixtures.js';
import ExcelJS from 'exceljs';

const longName='Тяга верхнего блока параллельным хватом';
const names=['Приседания','Жим штанги лёжа',longName];
const pane=page=>page.locator('#pgReviewSource');
const review=page=>page.locator('#pgv');
const lastWeek=page=>review(page).locator('#pg_days [data-di="0"] tr[data-ii="2"] [data-w="3"]');
const dataKeys=page=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>/^(?:t:)?lia_(pend|cache|live)(?:$|_)/.test(k)).sort());

async function fixture() {
  const book=new ExcelJS.Workbook();
  book.addWorksheet('Искусственный план').addRows([
    ['День 1'],['1','2','3','4'],
    [names[0],'3x10','4x10','4x9','4x8'],
    [names[1],'4x12','4x10','4x9','4x8'],
    [names[2],'3x11','3x10','4x9','4x8'],
  ]);
  return {name:'qa-ux09-source.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(await book.xlsx.writeBuffer())};
}

function pdfFixture(){
  const contents=`BT /F1 12 Tf 50 720 Td (Day 1) Tj ET
BT /F1 12 Tf 50 696 Td (QA Cable Row) Tj ET
BT /F1 12 Tf 300 696 Td (3x10) Tj ET
BT /F1 12 Tf 50 672 Td (QA Standing Press) Tj ET
BT /F1 12 Tf 300 672 Td (4x12) Tj ET`;
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(contents)} >>\nstream\n${contents}\nendstream`];
  let text='%PDF-1.4\n';
  const index=objects.map((value,i)=>{const off=Buffer.byteLength(text);text+=`${i+1} 0 obj\n${value}\nendobj\n`;return off});
  const xref=Buffer.byteLength(text);
  text+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  for(const n of index)text+=`${String(n).padStart(10,'0')} 00000 n \n`;
  text+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return {name:'qa-ux09-original.pdf',mimeType:'application/pdf',buffer:Buffer.from(text)};
}

async function boot(page,repo,{width,height,lang,theme}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  repo.data.workouts=[];repo.data.profile={programs:[],wgoal:3};
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux09');localStorage.setItem('t:lia_disc','1');localStorage.setItem('t:lia_onb','later');
  },{lang,theme});
  await page.goto('/app/#program');
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}

async function openFile(page,file){
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#pg_lbl').press('Enter')]);
  await chooser.setFiles(file);
  await expect(review(page)).toBeVisible();
  await expect(review(page).locator('#pgvt')).toBeFocused();
}

async function cancelEdited(page,{checkStay=false}={}){
  const cancel=review(page).locator('#pg_cancel'),leave=page.locator('#leave');
  await cancel.click();
  await expect(leave).toBeVisible();
  if(checkStay){
    await leave.locator('button[value=stay]').click();
    await expect(leave).toBeHidden();await expect(lastWeek(page)).toHaveValue('5×8');
    await cancel.click();await expect(leave).toBeVisible();
  }
  await leave.locator('button[value=leave]').click();
  await expect(review(page)).toBeHidden();
  await expect(page.locator('#pg_lbl')).toBeFocused();
}

for(const [width,height,lang,theme,title] of [
  [320,568,'ru','light','Текст из источника'],
  [390,844,'de','dark','Text aus der Quelle'],
  [1280,800,'en','light','Source text'],
  [768,1024,'ru','dark','Текст из источника'],
  [1920,1080,'de','light','Text aus der Quelle'],
]){
  test(`UX09 actual review source aligns and preserves edit/Cancel · ${width} ${lang}`,async({page,repo,errors},info)=>{
    await boot(page,repo,{width,height,lang,theme});
    const file=await fixture(),before=await dataKeys(page);
    await openFile(page,file);
    const side=pane(page), group=review(page).locator('#pg_more'), summary=side.locator('summary');
    await expect(summary).toHaveText(title);
    if(width<1024){
      await expect(side).not.toHaveAttribute('open','');
      await expect(side.locator('[data-ux09-source]').first()).toBeHidden();
      await summary.press('Enter');
    }
    await expect(side).toHaveAttribute('open','');
    await expect(side.locator('button span')).toHaveText(names);
    await expect(side.locator('.ux09-original')).toHaveCount(0);
    const a=await side.boundingBox(),b=await group.boundingBox();
    if(width>=1024)expect(a.x+a.width).toBeLessThan(b.x);
    else {expect(a.y+a.height).toBeLessThan(b.y);expect(a.x).toBe(b.x)}
    await expect(group.locator('.pgsrc > span[translate=no]')).toHaveText(names);
    const src=side.locator('[data-ux09-source="0:2"]'),row=group.locator('[data-di="0"] tr[data-ii="2"]');
    expect((await src.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await src.press('Enter');
    await expect(row.locator('.pg_ex')).toBeFocused();
    await expect(src).toHaveAttribute('aria-current','true');
    await expect(row).toHaveAttribute('data-ux09-current','');
    await expect(group.locator('.pg_c:visible')).toHaveCount(12);
    const first=group.locator('[data-di="0"] tr[data-ii="0"] [data-w="0"]');
    await first.click();await expect(first).toBeFocused();
    await expect(side.locator('[data-ux09-source="0:0"]')).toHaveAttribute('aria-current','true');
    await expect(side.locator('[aria-current=true]')).toHaveCount(1);
    const last=lastWeek(page);await expect(last).toHaveValue('4×8');
    const heightPx=width<700?44:38;
    expect((await last.boundingBox()).height).toBeGreaterThanOrEqual(heightPx);
    await last.click({position:{x:36,y:heightPx-5}});await expect(last).toBeFocused();
    await expect.poll(()=>last.evaluate(el=>{
      const r=el.getBoundingClientRect(),box=el.closest('.tscroll'),b=box.getBoundingClientRect(),x=r.left+r.width/2;
      const right=b.left+box.clientLeft+box.clientWidth;
      return {width:r.width,visible:r.left>=b.left&&r.right<=right+1,
        hit:document.elementFromPoint(x,r.bottom-3)===el};
    })).toEqual({width:72,visible:true,hit:true});
    await page.keyboard.press('ControlOrMeta+A');await page.keyboard.type('5×8');
    await expect(last).toHaveValue('5×8');
    expect(await review(page).locator('#pgform').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
    expect(repo.puts).toHaveLength(0);expect(await dataKeys(page)).toEqual(before);
    if(process.env.DOT_UX09_EVIDENCE) await page.screenshot({path:info.outputPath(`ux09-${width}-${lang}-${theme}.png`)});
    await cancelEdited(page,{checkStay:true});
    expect(repo.data.profile.programs).toEqual([]);expect(repo.puts).toHaveLength(0);
    await openFile(page,file);
    await expect(lastWeek(page)).toHaveValue('4×8');expect(errors).toHaveLength(0);
  });
}

test('UX09 a confident synthetic PDF exposes the exact existing local original, not a fake copy',async({page,repo,errors},info)=>{
  await boot(page,repo,{width:1280,height:800,lang:'en',theme:'dark'});
  const pdf=pdfFixture();
  await openFile(page,pdf);
  await expect(pane(page).locator('button span')).toHaveText(['QA Cable Row','QA Standing Press']);
  const source=pane(page).locator('.ux09-original');
  await expect(source).toBeVisible();await expect(source).toHaveAttribute('href',/^blob:http:\/\/localhost:/);
  await expect(source).toHaveAttribute('target','_blank');
  await expect(source).toHaveAttribute('rel','noopener');
  await expect(review(page).locator('.pg_c.unc')).toHaveCount(0);
  const raw=await source.evaluate(async a=>(await fetch(a.href)).text());
  expect(raw).toBe(pdf.buffer.toString());
  if(process.env.DOT_UX09_EVIDENCE){
    await source.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('ux09-local-pdf-1280-en-dark.png')});
  }
  await page.keyboard.press('Escape');
  await expect(review(page)).toBeHidden();await expect(page.locator('#pg_lbl')).toBeFocused();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});

test('UX09 explicit save remains the only write and uses the original editor value',async({page,repo,errors})=>{
  await boot(page,repo,{width:390,height:844,lang:'ru',theme:'light'});
  await openFile(page,await fixture());
  await lastWeek(page).fill('5×8');
  expect(repo.puts).toHaveLength(0);
  await review(page).locator('button[type=submit]').click();
  await expect(review(page)).toBeHidden();
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.profile.programs[0].days[0].items[2].plan[3].raw).toBe('5×8');
  expect(errors).toHaveLength(0);
});
