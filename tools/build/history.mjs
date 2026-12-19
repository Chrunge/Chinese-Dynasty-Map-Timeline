import assert from 'node:assert/strict';
import {exceptionFor} from './coverage.mjs';
import {core,polityKey,datasetFor} from './foundation.mjs';

// Volume-specific keys remain valid in URLs. Canonical keys belong to the whole atlas.
export const kinds=['territories','polities','people','events','topics','places','sources'];
export function historyCenter(periods,persons,events,journeys,places){
  const tables=Object.fromEntries(kinds.map(k=>[k,new Map()]));
  const add=(kind,id,title,fields={})=>{
    assert(typeof id==='string'&&id&&title&&!tables[kind].has(id),kind+' 重复或无效 '+id);
    const row={...fields,id,title,links:[]};
    tables[kind].set(id,row);
    return row;
  };
  // The same bibliography occurs in time volumes, profiles and captions.
  // Only an explicit identifier is allowed to collapse those occurrences.
  const sourceIds=new Map();
  function link(row,kind,id){
    if(kind==='sources')id=sourceIds.get(id)??id;
    if(!row.links.some(([k,key])=>k===kind&&key===id))row.links.push([kind,id]);
  }
  function cite(scope,key,source){
    const address=scope+'/'+key;
    const local=scope==='people'?key.split('/').at(-1):key;
    const separate=scope==='domains'||scope==='topics'||address.startsWith('people/extra/');
    const shared=!separate&&core.sources[local];
    const gazetteer=!separate&&(core.extensions.historical[local]||core.extensions.medieval[local]);
    const id=shared?'timeline/'+local:gazetteer?'gazetteer/'+local:address;
    sourceIds.set(address,id);
    const title=source.title||source[0],path=source.url||source[1]||'';
    const url=path&&!/^https?:/.test(path)?'https://zh.wikisource.org/zh-hans/'+path:path;
    if(shared)assert.equal(url,shared.url,'史源编号冲突 '+address);
    if(!tables.sources.has(id))add('sources',id,title,{url,aliases:[],citations:[]});
    const existing=tables.sources.get(id);
    assert.equal(existing.url,url,'史源编号冲突 '+id);
    if(title!==existing.title&&!existing.aliases.includes(title))existing.aliases.push(title);
    if(!existing.citations.includes(address))existing.citations.push(address);
    return id;
  }
  function site(id,p){
    const row=tables.places.get(id)||add('places',id,p.name,{modern:p.modern,xy:p.xy,aliases:p.aliases||[],mentions:[]});
    assert.equal(row.title,p.name,id+' 地名冲突');
    return row;
  }
  for(const [id,p] of Object.entries(journeys.sites))site(id,p);
  for(const p of places.rows){
    const id=p.id.startsWith('topic/')?p.id.slice(6):p.id;
    site(id,p).mentions.push({volume:p.volume,start:p.start,end:p.end,href:p.href});
  }
  for(const [id,record] of events){
    const e=add('events',id,record.entries[0].title,{year:record.year,entries:record.entries,accounts:[]});
    for(const t of record.topics)link(e,'topics',t.id);
  }
  for(const [id,s] of Object.entries(persons.sources))cite('people',id,s);
  for(const [id,p] of Object.entries(persons.people)){
    const person=add('people',id,p.name,{aliases:p.aliases,records:p.records,activities:p.activities,stages:p.stages});
    for(const r of [...p.records,...p.activities,...p.stages]){
      for(const ref of r.sources)link(person,'sources','people/'+ref);
      if(r.eventId)link(person,'events',r.eventId);
    }
    for(const key of p.events)link(person,'events',key);
    for(const t of p.topics)link(person,'topics',t.id);
  }
  const peopleWithoutProfile=new Set([...tables.people.values()].filter(row=>!row.records.length).map(row=>row.id));
  for(const [key,ref] of Object.entries(journeys.sources))cite('topics',key,ref);
  for(const {id,title,categories,steps,people,related,paths,tag,intro,volumes} of journeys.topics){
    const topic=add('topics',id,title,{categories,steps,paths,tag,intro,volumes});
    for(const p of people)link(topic,'people',p);
    for(const other of related||[])link(topic,'topics',other);
    for(const s of steps){
      link(topic,'places',s.site);
      link(topic,'sources','topics/'+s.source);
      if(s.eventId)link(topic,'events',s.eventId);
      for(const key of s.people||[]){
        link(topic,'people',key);
        if(peopleWithoutProfile.has(key))link(tables.people.get(key),'sources','topics/'+s.source);
      }
    }
  }
  for(const v of Object.values(periods)){
    const volume=v.volume;
    const polity=key=>polityKey(volume,key);
    for(const s of v.sources)cite(volume,s.id,s);
    for(const p of v.register||[]){
      const row=site(p.id,p);
      if(p.xy&&!row.xy)row.xy=p.xy;
      if(p.aliases)row.aliases=[...new Set([...row.aliases,...p.aliases])];
      if(p.source)link(row,'sources',volume+'/'+p.source);
    }
    for(const s of v.states){
      const id=polity(s.id);
      const row=tables.polities.get(id)||add('polities',id,s.name,{spans:[],aliases:[],chronologies:[]});
      const seats=v.variants.filter(p=>p.state===s.id);
      row.aliases=[...new Set([...row.aliases,s.name,...seats.map(seat=>seat.name)].filter(name=>name&&name!==row.title))];
      const rulers=v.rulers.filter(r=>r.stateId===s.id);
      row.spans.push({volume,localId:s.id,name:s.name,start:Math.min(v.start,s.start),
        end:Math.max(v.last,(s.fall??v.last-1)+1),interruptions:s.interruptions||[],seats,rulers});
      for(const seat of [v.places.find(p=>p.id===s.id),...seats].filter(Boolean)){
        const siteId=seat.site||volume+'/'+s.id+'/'+seat.city;
        if(tables.places.has(siteId)){
          const place=tables.places.get(siteId);
          if(!place.xy)place.xy=seat.xy||v.places.find(p=>p.id===s.id).xy;
          link(row,'places',siteId);
        }
        if(seat.source)link(row,'sources',volume+'/'+seat.source);
      }
      for(const rule of rulers){
        for(const ref of rule.sourceIds||[])link(row,'sources',volume+'/'+ref);
        if(rule.personId){
          const person=tables.people.get(rule.personId);
          assert(person,volume+' 任期缺少人物 '+rule.id);
          link(row,'people',person.id);
          link(person,'polities',row.id);
        }
      }
    }
    for(const e of v.events){
      const event=tables.events.get(e.eventId);
      assert(event&&event.year===e.year,e.key+' 纪年冲突');
      const siteId=e.original?.site||e.site||volume+'/event/'+e.key;
      site(siteId,{name:e.site?tables.places.get(siteId)?.title||e.place:e.place,modern:e.modern,xy:e.xy});
      const polityIds=e.ids.map(polity);
      event.accounts.push({volume,shared:e.original?datasetFor(volume)+'/'+e.original.id:undefined,key:e.key,title:e.title,siteId,polityIds,date:e.date,paragraphs:e.paragraphs,basis:e.how});
      link(event,'places',siteId);
      for(const id of polityIds)link(event,'polities',id);
      for(const id of e.people)link(event,'people',id);
      for(const id of new Set([...(e.sourceIds||[]),...(e.original?.sourceIds||[])]))link(event,'sources',volume+'/'+id);
    }
    for(const [id,source] of Object.entries(v.domains?.references||{}))cite('domains',id,source);
    for(const r of v.domains?.entries||[]){
      const id=[volume,r.kind,r.start,r.name].join('/');
      const row=add('territories',id,r.name,{volume,start:r.start,end:r.end,kind:r.kind,
        note:r.note,xy:r.xy,basis:r.basis,shapes:r.areas.map(k=>v.domains.regions[k])});
      if(r.state)link(row,'polities',polity(r.state));
      for(const ref of r.sources)link(row,'sources','domains/'+ref);
    }
    // Local activity areas have their own record type. They are never promoted to boundaries.
    for(const area of v.areas||[]){
      // The shared Eastern Zhou table includes changes outside this volume.
      // Carry forward only its initial owner and the changes within the displayed interval.
      const initial=area.owners.findLastIndex(([year])=>year>=v.start);
      const owners=area.owners.slice(Math.max(initial,0)).filter(([year])=>year>=v.last)
        .map(([year,id])=>[Math.min(v.start,year),id==='-'?null:polity(id)]);
      if(!owners.some(([,id])=>id))continue;
      const row=add('territories',volume+'/area/'+area.name,area.name,{volume,kind:'activity',shapes:[area.points],owners});
      for(const [,id] of owners)if(id)link(row,'polities',id);
      for(const ref of area.sources||[])link(row,'sources',volume+'/'+ref);
    }
    if(v.west)for(const [key,points] of Object.entries(v.zones)){
      const {start,end}=tables.polities.get(polity(key)).spans.find(s=>s.volume===volume);
      const row=add('territories',volume+'/fief/'+key,v.places.find(p=>p.id===key).name,{volume,start,end,kind:'fief',shapes:[points],
        outposts:v.outposts.filter(([id])=>id===key),relation:v.fiefs[key]});
      link(row,'polities',polity(key));
    }
  }
  for(const [book,b] of Object.entries(core.books)){
    if(book==='xia-shang')continue;
    for(const {uid,id,name,start,end} of b.states){
      const row=tables.polities.get(uid);
      assert(row,book+' 缺少政权 '+id);
      row.chronologies.push({book,id,name,start,end,reason:exceptionFor(book,id)?.[6]});
      if(row.title!==name&&!row.aliases.includes(name))row.aliases.push(name);
    }
  }
  validateHistory(tables);
  return tables;
}
export function validateHistory(tables){
  for(const kind of kinds){
    assert(tables[kind]?.size,kind+' 资料为空');
    for(const [id,r] of tables[kind]){
      assert.equal(r.id,id);
      if(kind==='places')assert(r.xy?.length===2&&r.xy.every(Number.isFinite),id);
      if(kind==='polities')assert(r.spans.every(s=>s.start>=s.end),id);
      if(kind==='territories')for(const [,owner] of r.owners||[]){
        if(owner)assert(r.links.some(([k,key])=>k==='polities'&&key===owner),id+' 归属没有政权关联 '+owner);
      }
      for(const [target,key] of r.links)assert(tables[target]?.has(key),kind+'/'+id+' 缺少关联 '+target+'/'+key);
    }
  }
}
