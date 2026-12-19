import {sharedSite} from './foundation.mjs';
import assert from 'node:assert/strict';
import {json} from './files.mjs';
export function westernAtlas(base,geo){
  const records=json('west-timeline');
  const local=json('west');
  const {extra,events:added,fiefs,areas}=json('west-fiefs');
  for(const [id,name,city,x,y,modern,start,basis,info] of extra){
    records.states.push({id,name,start});
    local.places.push({id,name,city,xy:[x,y],label:[x-.36,y+.28],modern,now:modern+'一带',basis,info,kind:'region',color:id==='shen'?'#537782':'#9e6544'});
    local.zones[id]=[[x-.39,y],[x-.19,y+.28],[x+.24,y+.23],[x+.4,y-.13],[x-.08,y-.29]];
  }
  local.events.push(...added);
  for(const [id,start,end,,pts] of areas)local.outposts.push([id,start,end,pts]);
  for(const place of local.places)assert(fiefs[place.id]);
  const royals=records.rulers.filter(r=>r.stateId==='zhou');
  assert.equal(royals.length,local.notes.length);
  const points=xy=>assert(xy.length===2&&xy.every(Number.isFinite)&&xy[0]>101&&xy[0]<125&&xy[1]>25&&xy[1]<43);
  const city=name=>assert(geo.cities.some(c=>c[0]===name),'缺少对照城市 '+name);
  const starts=new Map(records.states.map(p=>[p.id,p.start]));
  assert.deepEqual(new Set(local.places.map(p=>p.id)),new Set(starts.keys()));
  for(const p of local.places){points(p.xy);points(p.label);city(p.modern)}
  for(const p of local.variants){
    assert(starts.has(p.state)&&p.start>=p.end);
    if(p.xy)points(p.xy);
    if(p.modern)city(p.modern);
    p.zone?.forEach(points);
  }
  for(const [id,polygon] of Object.entries(local.zones)){assert(starts.has(id));polygon.forEach(points)}
  const events=local.events.map(item=>{
    const original=records.events.find(e=>e.id===item.key);
    if(original){
      const {name:place,xy,modern}=sharedSite(original);
      Object.assign(item,{place,xy,modern});
    }
    const year=original?.year??item.year;
    assert(Number.isInteger(year)&&year<=records.start&&year>=records.end-1);
    points(item.xy);city(item.modern);
    for(const id of item.ids)assert(starts.get(id)>=year,id+' 尚未出现');
    return {...item,year,original,short:original?.name||item.title};
  });
  events.sort((a,b)=>b.year-a.year);
  assert.equal(new Set(events.map(e=>e.key)).size,events.length);
  assert(records.events.every(e=>events.some(item=>item.key===e.id)));
  assert(events.every((e,i)=>!i||e.year<=events[i-1].year));
  return {...records,...local,events,royals,fiefs,west:true,timeline:true,volume:"west",title:"西周",last:770,scale:[1046,1000,950,900,841,800,770],rivers:base.rivers,
    geo:{...base.geo,minor:[]}};
}
