// Only for explicitly imported files. Keep identifiers already referenced by programs.
export function backupWorkouts(rows,existing=[]){
  const taken=new Set(), next=new Map();
  for(const w of rows){
    if(w.id==null||w.id==='')continue;
    const id=String(w.id);
    if(!['string','number'].includes(typeof w.id)||!id.trim()||taken.has(id))throw new Error('Ambiguous workout ID');
    taken.add(id);
  }
  const current=new Map(existing.map(w=>[String(w.id),w]));
  return rows.map(w=>{
    if(w.id!=null&&w.id!=='')return w;
    const base='w-'+w.date;
    let n=next.get(base)||1;
    for(;;n++){
      const id=n===1?base:base+'-'+n;
      if(taken.has(id))continue;
      const prior=current.get(id);
      if(prior&&JSON.stringify({...prior,id:undefined})!==JSON.stringify({...w,id:undefined}))continue;
      taken.add(id);
      next.set(base,n+1);
      return {...w,id};
    }
  });
}
