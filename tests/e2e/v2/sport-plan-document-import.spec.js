import {test,expect,withToken} from '../fixtures.js';

function textPdf(lines){
  const stream=lines.map((line,i)=>`BT /F1 12 Tf 50 ${720-i*24} Td (${line}) Tj ET`).join('\n');
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
  let text='%PDF-1.4\n';
  const offsets=objects.map((value,i)=>{const n=Buffer.byteLength(text);text+=`${i+1} 0 obj\n${value}\nendobj\n`;return n;});
  const xref=Buffer.byteLength(text);
  text+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  for(const n of offsets)text+=`${String(n).padStart(10,'0')} 00000 n \n`;
  text+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(text);
}

for(const format of ['pdf','csv'])test(`SP-09 · ${format.toUpperCase()} sports import is editable and never auto-saves`,async({page,repo,errors})=>{
  const pdf=format==='pdf',sport=pdf?'swim':'run';
  const payload=pdf?{name:'swim-plan.pdf',mimeType:'application/pdf',buffer:textPdf(['50 meters 45 sec rest 15 sec 8x','25 meters 30 sec rest 10 sec 4x'])}:
    {name:'run-plan.csv',mimeType:'text/csv',buffer:Buffer.from('Distance (km);Work (min);Rest (s);Repeats\n0.4;1.5;45;3\n0.2;1;20;1')};
  const original=structuredClone(repo.data.workouts);
  await withToken(page);
  await page.addInitScript(()=>localStorage.setItem('lia_lang','ru'));
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const panel=page.locator('#pg_sport_plans');
  await panel.locator(':scope > details > summary').click();
  await panel.locator(`[data-sp-new=${sport}]`).click();
  const form=panel.locator('#pg_sport_form'),area=form.locator('.pg-sport-import');
  await form.locator('[name=title]').fill('Контрольный план');
  await area.locator('summary').click();
  await area.locator('[data-sp-file]').setInputFiles(payload);
  await expect(area.getByRole('status')).toContainText('Строки добавлены в черновик');
  await expect(form.locator('[name=distance]')).toHaveCount(2);
  for(const [name,expected] of Object.entries(pdf?{distance:'50',time:'45',rest:'15',repeat:'8'}:{distance:'0.4',time:'90',rest:'45',repeat:'3'}))
    await expect(form.locator(`[name=${name}]`).first()).toHaveValue(expected);
  await form.locator('[name=rest]').first().fill('50');
  expect(repo.puts).toHaveLength(0);
  if(pdf){
    await form.locator('[data-sp-cancel]').click();
    await expect(form).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);
    expect(repo.data.profile.sportPlans).toBeUndefined();
  }else{
    await form.getByRole('button',{name:'Сохранить',exact:true}).click();
    await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.rows[0]).toMatchObject({m:400,s:90,rest:50,repeat:3});
    expect(repo.puts).toHaveLength(1);
  }
  expect(repo.data.workouts).toEqual(original);
  expect(errors).toEqual([]);
});
