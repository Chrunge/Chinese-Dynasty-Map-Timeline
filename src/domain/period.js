// Shared timeline axis. Internally 1 BCE = 1, 1 CE = 0, 2 CE = -1.
function toAxis(date){
  if(!date||!['BCE','CE'].includes(date.era)||!Number.isSafeInteger(date.year)||date.year<=0)throw RangeError('纪年必须注明时代与正整数年份');
  return date.era==='BCE'?date.year:1-date.year;
}
function parseYear(value,bare='CE'){
  const m=/^(约?(?:公元)?前|公元|CE|BCE)?([1-9]\d{0,5})年?$/i.exec(String(value).replaceAll(/\s/g,''));
  if(!m)return null;
  return toAxis({era:m[1]?(/前|bce/i.test(m[1])?'BCE':'CE'):bare,year:Number(m[2])});
}
function yearLabel(y){return y>0?'前'+y:'公元'+(1-y)}
function westYear(y){return (y>841?'约':'')+yearLabel(y)+'年'}
function westRange(r){return (r.start>841?'约':'')+yearLabel(r.start)+'—'+yearLabel(r.end)+'年'}
function yearParam(y){return y>0?String(y):'CE'+(1-y)}
function volumeFor(volumes,year,preferred){
  const matches=volumes.filter(v=>year<=v.start&&year>=v.last);
  return matches.find(v=>v.volume===preferred)??matches.at(-1);
}
function westPeriod(records,year){
  if(!Number.isInteger(year)||year>records.start||year<records.last)throw RangeError('超出本图纪年范围');
  const spans=r=>r.start>=year&&year>=r.end;
  const reigning=r=>!r.contextual&&Math.max(r.start,r.accession??r.start)>=year&&year>=r.end;
  const kings=records.royals.filter(r=>reigning(r)&&(r.from==null||year<=r.from));
  const active=new Map();
  for(const origin of records.places){
    const polity=records.states.find(s=>s.id===origin.id);
    if(year>polity.start||year<=polity.fall||polity.interruptions?.some(spans))continue;
    const change=records.variants.find(c=>c.state===origin.id&&spans(c));
    const rules=records.rulers.filter(r=>r.stateId===origin.id&&reigning(r));
    const current={...origin,...change,king:rules.map(r=>r.name).join('、'),lands:[]};
    for(const {state,start,end,values} of records.overrides||[]){
      if(state===origin.id&&spans({start,end}))Object.assign(current,values);
    }
    active.set(origin.id,current);
  }
  const events=records.events.filter(e=>e.year===year);
  const sites=records.sites.filter(([,x,y,start,end])=>spans({start,end}));
  const changes=[];
  for(const region of records.areas||[]){
    const idx=region.owners.findLastIndex(([date])=>date>=year);
    if(idx===-1)continue;
    const [date,id]=region.owners[idx];
    active.get(id)?.lands.push(region);
    const prior=region.owners[idx-1]?.[1];
    if(date===year&&prior&&prior!=='-'&&id!=='-')changes.push({name:region.name,prior,id});
  }
  if(records.west){
    for(const [id,start,end,points] of records.outposts){
      if(spans({start,end}))active.get(id)?.lands.push({points});
    }
  }
  return {year,kings,active,events,sites,changes,phase:records.phases?.find(spans)};
}

if(typeof module!=='undefined')module.exports={toAxis,parseYear,yearLabel,yearParam,westYear,westRange,westPeriod,volumeFor};
