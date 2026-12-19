// A browser-local report for the explicitly selected journal session.
import {dLong,esc} from './core.js';
import {getLang,tr,t} from './i18n.js';
import {loadExcelJS} from './export.js';
import {printReport} from './report.js';
import {intervalReviewRows} from './sport-plan-fact.js';

export const countFields={full:'Выполнено',partial:'Частично',skipped:'Пропущено',unrecorded:'Не отмечено',extra:'Сверх плана'};
const outcomes={...countFields,unassigned:'Без связи с планом'};
export function reviewReport(entry,act,review,unassigned,metricText) {
  const hold=entry.plan.rows[0]?.kind==='holds';
  const swim=entry.plan.sport==='swim', factor=swim?1:1000;
  const kpis=Object.entries(countFields).map(([key,label])=>[tr(label),review.counts[key]]);
  kpis.push([tr('Без связи с планом'),unassigned.length]);
  const common=intervalReviewRows(entry,review,unassigned).map(r=>{
    const label=r.index?(hold?r.row.label:t('Отрезок {0}',r.index)):'';
    const attempt=r.fact?.occurrence??null, count=r.count;
    // A skipped item has no measurements. Absence differs from a value of zero.
    const {m,s,label:actualLabel}=r.fact||{}, actual=r.outcome==='skipped'?null:{m,s,label:actualLabel};
    return {label,attempt,count,outcome:tr(outcomes[r.outcome]),row:r.row,actual};
  });
  return {title:entry.title,sub:dLong(act.date),kpis,
    paper:{cols:[hold?'Движение':'Отрезок по плану','Номер повтора','Количество','План','Факт','Статус'].map(x=>[tr(x)]),
      rows:common.map(r=>[r.label,r.attempt??'',r.count,r.row?[metricText(r.row,entry.plan.sport),r.row.rest===undefined?'':t('Отдых: {0} с',r.row.rest)].filter(Boolean).join(' · '):'',r.actual?metricText(r.actual,entry.plan.sport,true):'',r.outcome])},
    sheet:hold?{cols:['Движение','Номер повтора','Количество','План, с','Отдых по плану, с','Факт','Факт, с','Статус'].map(tr),
      rows:common.map(r=>[r.label,r.attempt,r.count,r.row?.s??null,r.row?.rest??null,r.actual?.label??null,r.actual?.s??null,r.outcome])}:
    {cols:['Отрезок по плану','Номер повтора','Количество',swim?'План, м':'План, км','План, с','Отдых по плану, с',swim?'Факт, м':'Факт, км','Факт, с','Статус'].map(tr),
      rows:common.map(r=>[r.label,r.attempt,r.count,r.row?.m===undefined?null:r.row.m/factor,r.row?.s??null,r.row?.rest??null,
        r.actual?.m===undefined?null:r.actual.m/factor,r.actual?.s??null,r.outcome])}};
}
export function printSportReview(model) {
  printReport({title:model.title,sub:model.sub,lang:getLang(),kpis:model.kpis,
    tables:[{cols:model.paper.cols,rows:model.paper.rows.map(row=>row.map(esc))}],
    footer:tr('носит информационный характер и не заменяет врача и тренера.')});
}
export async function exportSportReview(model) {
  const Excel=await loadExcelJS(), book=new Excel.Workbook();
  const sheet=book.addWorksheet(tr('План и факт'));
  sheet.addRow([model.title]);
  sheet.addRow([model.sub]);
  for (const summary of model.kpis) sheet.addRow(summary);
  sheet.addRow([]);
  const header=sheet.addRow(model.sheet.cols);
  header.font={bold:true};
  for (const row of model.sheet.rows) sheet.addRow(row);
  sheet.columns.forEach((column,i)=>{column.width=i===0?28:18;});
  const buf=await book.xlsx.writeBuffer();
  const object=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const link=document.createElement('a');
  link.href=object;link.download='strebivo-sport-review.xlsx';link.click();
  setTimeout(()=>URL.revokeObjectURL(object),1000);
}
