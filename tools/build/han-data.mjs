import assert from 'node:assert/strict';
import {json,date,references,gazetteer} from './volume.mjs';

export function chronologyAtlas(volume,base,geo){
  const book=json(volume),timeline=json(volume+'-timeline');
  const {title,dataset,home}=book;
  const reading=book.reading.map(([head,body])=>'<h3>'+head+'</h3><p>'+body+'</p>').join('');
  const start=date(book.start),last=date(book.end);
  const refs=references();
  const registry=new Map([...gazetteer(geo,refs)].filter(([,p])=>p.start>=last&&p.end<=start));
  const phases=book.phases.map(([d,name,note],i)=>({name,note,start:date(d),
    end:i+1===book.phases.length?last:date(book.phases[i+1][0])+1}));
  const states=book.states.map(s=>({id:s.id,name:s.name,start:date(s.start),fall:date(s.end)-1}));
  function seat(key,source,info,label,city){
    const site=registry.get(key);
    assert(site&&refs[source],key);
    return {site:key,city:city||site.name,modern:site.modern,now:site.now,xy:site.xy,info,basis:refs[source].title,source,...(label?{label}:{})};
  }
  const places=book.states.map(({id,name,color,kind,seat:key,source,info,label})=>({
    id,name,color,kind,...seat(key,source,info,label)
  }));
  const variants=book.variants.map(([state,from,to,key,name,source,info,label,city])=>{
    const p=places.find(p=>p.id===state);
    assert(p&&date(from)>=date(to),state);
    return {state,start:date(from),end:date(to),name,...seat(key,source,info||p.info,label,city)};
  });
  const {cycles,areas}=json(volume+'-lands');
  for(const area of areas){
    const {changes,sources}=cycles[area.chain];
    assert(sources.length&&sources.every(k=>refs[k]),area.name);
    area.owners=changes.map(([year,id])=>[date(year),id]);
    area.sources=sources;
  }
  const sources=[...timeline.sources,...Object.values(refs)];
  const events=json(volume+'-events').map(row=>{
    const original=row.entry?timeline.events.find(e=>e.id===row.entry):null;
    assert(row.entry?original&&row.date==null&&row.site==null:refs[row.source],row.title+' 纪年或史源');
    const year=original?.year??date(row.date),site=original?.site??row.site,p=registry.get(site);
    assert(p&&p.start>=year&&year>=p.end,row.title+' 地名');
    const key=original?.id||row.source+'-'+row.site+'-'+(year>0?'bce'+year:'ce'+(1-year));
    const sourceIds=original?.sourceIds||[row.source];
    const how=p.now+'。';
    return {key,site,original,sourceIds,year,title:row.title,short:original?.name||row.title,
      place:p.name,xy:p.xy,modern:p.modern,now:p.now,ids:row.ids,paragraphs:[row.story],how,
      tag:original?.kind||'史事'};
  }).sort((a,b)=>b.year-a.year);
  assert(timeline.events.every(e=>events.some(t=>t.key===e.id)));
  const rulers=timeline.rulers.map(r=>({...r,name:r.name.replace(/（.*?）/g,'')}));
  const royals=rulers.filter(r=>book.principal.includes(r.stateId));
  const sites=[...registry.values()].map(p=>[p.name,...p.xy,p.start,p.end,p.id,!!p.major]);
  const zones=Object.fromEntries(places.map(p=>[p.id,[]]));
  return {volume,title,start,last,timeline:true,dataset,home,reading,
    states,places,variants,areas,zones,events,rulers,royals,sources,phases,sites,register:[...registry.values()],
    scale:book.scale.map(date),
    rivers:base.rivers,geo:{...base.geo,minor:[]}};
}
