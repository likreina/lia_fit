// Null is an unrecorded bucket, not zero or an interpolated observation.
export function spark(vals,cls=''){
  const v=vals.map(x=>x==null?null:+x),ok=v.filter(x=>x!=null&&Number.isFinite(x));
  if(ok.length<2)return '';
  const W0=120,H0=40,lo=Math.min(...ok),hi=Math.max(...ok),span=hi-lo||1,n=v.length;
  const runs=[];
  let current=null;
  v.forEach((x,i)=>{
    if(x==null||!Number.isFinite(x)){current=null;return;}
    if(!current){current=[];runs.push(current);}
    current.push([i*(W0/(n-1)),H0-4-(x-lo)/span*(H0-10)]);
  });
  const last=runs.at(-1).at(-1);
  let stroke='',area='',dots='';
  for(const points of runs){
    if(points.length===1){
      const [x,y]=points[0];
      if(points[0]!==last)dots+=`<circle cx="${x}" cy="${y}" r="2" class="sd"/>`;
      continue;
    }
    const d=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join('');
    stroke+=d;
    area+=`${d}L${points.at(-1)[0]} ${H0}L${points[0][0]} ${H0}Z`;
  }
  return `<svg class="spark ${cls}" viewBox="0 0 ${W0} ${H0}" preserveAspectRatio="none" aria-hidden="true"><path d="${area}" class="sa"/><path d="${stroke}" class="sl"/>${dots}<circle cx="${last[0]}" cy="${last[1]}" r="3" class="sd"/></svg>`;
}
