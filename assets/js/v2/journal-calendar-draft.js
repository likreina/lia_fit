// Read-only inspection of the existing manual workout draft; never repair or
// delete opaque storage as a side effect of entering Calendar.
export function inspectJournalDraft(raw){
  if(raw===null)return {kind:'none'};
  try{
    const draft=JSON.parse(raw);
    if(!draft||!Array.isArray(draft.rows)||!draft.rows.length||!draft.rows.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))return {kind:'unreadable'};
    if(typeof draft.date!=='string')return {kind:'unreadable'};
    if(draft.date!==''){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date))return {kind:'unreadable'};
      const date=new Date(draft.date+'T00:00:00.000Z');
      if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==draft.date)return {kind:'unreadable'};
    }
    return {kind:'draft',draft};
  }catch{return {kind:'unreadable'};}
}
