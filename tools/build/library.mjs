import assert from 'node:assert/strict';
import {json} from './volume.mjs';
import {interval,orderEvents} from './chronology.mjs';
import time from '../../src/domain/period.js';

export function identities(snapshot=json('people'),local=json('identities')){
  const {people,activities,sources}=snapshot;
  const topicSources=json('topic-atlas').sources;
  for(const [id,p] of Object.entries(local.people)){
    assert(!people[id]&&p.topic,id);
    people[id]={...p,records:[]};
    if(p.source){
      const [title,path]=topicSources[p.source]||[];
      assert(title&&path&&p.role&&p.summary,id+' 缺少人物出处');
      const key='extra/'+p.source;
      sources[key]={title,url:path.startsWith('https://')?path:'https://zh.wikisource.org/zh-hans/'+path};
      people[id].records.push({book:'extra',role:p.role,summary:p.summary,sources:[key]});
    }
  }
  for(const [id,aliases] of Object.entries(local.aliases)){
    assert(people[id],id);
    people[id].aliases=[...new Set([...people[id].aliases,...aliases])];
  }
  const checked=new Set();
  for(const [id,p] of Object.entries(people)){
    assert(/^[a-z0-9-]+$/.test(id)&&p.name&&Array.isArray(p.aliases),id);
    p.activities=[];p.stages=[];p.events=[];p.topics=[];
    for(const r of p.records)assert(r.sources?.length&&r.sources.every(k=>sources[k]?.url?.startsWith('https://')),id);
  }
  for(const a of activities){
    const uid=(a.biography?'biography/':'activity/')+a.book+'/'+a.id;
    assert(!checked.has(uid)&&people[a.person]&&a.sources?.length&&a.sources.every(k=>sources[k]?.url?.startsWith('https://')),a.id);
    checked.add(uid);
    people[a.person][a.biography?'stages':'activities'].push({...a,uid});
  }
  return {people,sources};
}

// A volume key remains a permanent local address. Only listed correspondences share an identity.
export function connectEvents(periods,people,{groups,details}=json('events')){
  const rows=new Map(),events=new Map(),aliases=new Map();
  for(const v of Object.values(periods))for(const e of v.events){
    const address=v.volume+'/'+e.key;
    assert(!rows.has(address),address);
    rows.set(address,{v,e});
  }
  for(const {id,refs} of groups){
    assert(refs.includes(id)&&refs.length>=2,id);
    for(const ref of refs){
      assert(rows.has(ref)&&!aliases.has(ref),ref);
      aliases.set(ref,id);
    }
  }
  for(const [address,{v,e}] of rows){
    const id=aliases.get(address)||address;
    const record=events.get(id)||{id,year:e.year,entries:[],topics:[]};
    assert.equal(record.year,e.year,id+' 跨卷年份不一致');
    assert(!record.entries.some(x=>x.volume===v.volume),id+' 重复分卷');
    e.eventId=id;
    const extra=details[id]||{};
    if(extra.date)e.date=interval(extra.date,e.year);
    if(e.original)assert.equal(e.original.uid,id,address+' 共享事件编号不符');
    e.people=[...new Set([...(extra.people||[]),...(e.original?.participants||[])])];
    for(const key of e.people)assert(people[key],key);
    record.entries.push({volume:v.volume,title:e.title,place:e.place,key:e.key,
      url:v.volume+'.html#year='+time.yearParam(e.year)+'&event='+e.key});
    events.set(id,record);
  }
  // A parallel account can carry only a subset of the same event's participants.
  // Keep account-specific lists on the map and use their union for reverse lookup.
  for(const id in details)assert(events.has(id),id);
  for(const v of Object.values(periods))orderEvents(v.events);
  return events;
}

// The early maps describe capitals through the active polity and its successive seats.
function capitalSpans(v){
  const spans=[],last=new Map();
  for(let y=v.start;y>=v.last;y--){
    for(const [id,p] of time.westPeriod(v,y).active){
      if(!p.city||!p.modern)continue;
      const old=last.get(id);
      if(old&&old.name===p.city&&old.modern===p.modern&&old.end===y+1)old.end=y;
      else{
        const row={id,name:p.city,modern:p.modern,start:y,end:y};
        spans.push(row);last.set(id,row);
      }
    }
  }
  return spans;
}

export function placeDirectory(periods,sites,groups=json('locations')){
  const byId=new Map(),rows=[];
  for(const [id,p] of Object.entries(sites))byId.set(id,p);
  for(const v of Object.values(periods)){
    const register=v.register||capitalSpans(v);
    const seen=new Set();
    for(const p of register){
      const id=v.register?p.id:v.volume+'/'+p.id+'/'+p.name;
      const old=byId.get(id);
      if(v.register&&old)assert(old.name===p.name&&old.modern===p.modern,id+' 地名冲突');
      byId.set(id,p);
      const y=Math.min(p.start,v.start),end=Math.max(p.end,v.last);
      assert(y>=end,id+' 地名超出分卷');
      const href=v.volume+'.html#year='+time.yearParam(y)+'&place='+p.id;
      if(seen.has(href))continue;
      seen.add(href);
      rows.push({id,volume:v.volume,title:v.title,name:p.name,modern:p.modern,
        terms:[p.name,p.modern,...(p.aliases||[])],start:y,end,href});
    }
  }
  const membership=new Map(),keys=new Set();
  for(const group of groups){
    assert(!keys.has(group.id)&&group.label&&group.sites.length,group.id);
    keys.add(group.id);
    for(const id of group.sites){
      assert(byId.has(id)&&!membership.has(id),id+' 地名归组冲突');
      membership.set(id,group);
    }
  }
  for(const r of rows)r.lineage=membership.get(r.id)?.id;
  return {rows,groups};
}

export function library(periods,journeys,events,{people,sources}){
  const targets=new Map();
  for(const v of Object.values(periods))for(const e of v.events){
    const r=events.get(e.eventId);
    e.parallels=r.entries.filter(p=>p.volume!==v.volume);
    for(const id of e.people)if(!people[id].events.includes(e.eventId))people[id].events.push(e.eventId);
    if(e.original)targets.set((v.dataset||'atlas')+'/'+e.key,r.id);
  }
  function addTopic(id,t,step){
    assert(people[id],t.id+' '+id);
    if(!people[id].topics.some(x=>x.id===t.id))people[id].topics.push({id:t.id,title:t.title,step});
  }
  for(const t of journeys.topics){
    for(const [i,s] of t.steps.entries()){
      for(const key of s.people||[])addTopic(key,t,i+1);
      if(!s.eventId)continue;
      const r=events.get(s.eventId);
      if(!r.topics.some(x=>x.id===t.id))r.topics.push({id:t.id,title:t.title,url:'journeys.html#route='+t.id+'&step='+(i+1)});
    }
    for(const id of t.people)addTopic(id,t,1);
  }
  for(const v of Object.values(periods)){
    v.routeLinks={};
    for(const e of v.events)v.routeLinks[e.key]=events.get(e.eventId).topics;
  }
  const profiles={},names=[],titles={atlas:'先秦',extra:'专题人物'};
  for(const v of Object.values(periods))titles[v.volume]=v.title;
  for(const [id,p] of Object.entries(people)){
    if(p.topic)assert(p.topics.some(t=>t.id===p.topic),id+' 缺少人物专题');
    const book=p.records[0]?.book||'extra';
    const bundle=profiles[book]??={people:{},sources:{}};
    for(const r of [...p.records,...p.activities,...p.stages]){
      for(const k of r.sources)bundle.sources[k]=sources[k];
      if(r.entry)r.eventId=targets.get(r.book+'/'+r.entry);
    }
    bundle.people[id]=p;
    names.push({id,name:p.name,aliases:p.aliases,book,role:p.records[0]?.role||'地图人物',
      eras:[...new Set(p.records.map(r=>titles[r.book]))],
      events:[...new Set([...p.events,...[...p.activities,...p.stages].map(a=>a.eventId).filter(Boolean)])],topics:p.topics.map(t=>t.id)});
  }
  const places=placeDirectory(periods,journeys.sites);
  // These sites link directly to the travel account that mentions them.
  const extra=json('topic-atlas').sites;
  for(const t of journeys.topics)for(const [i,s] of t.steps.entries()){
    const p=extra[s.site];
    if(!p)continue;
    places.rows.push({id:'topic/'+s.site,volume:'journeys',name:p.name,modern:p.modern,
      title:t.title+' · 第'+(i+1)+'站',terms:[p.name,p.modern,p.now],start:s.year,end:s.year,
      href:'journeys.html#route='+t.id+'&step='+(i+1)});
  }
  const directory={names,events:Object.fromEntries(events),titles,topics:journeys.topics.map(t=>({
    id:t.id,title:t.title,tag:t.tag,categories:t.categories,volumes:t.volumes,
    years:[...new Set(t.steps.map(s=>s.year))],
    terms:[...new Set(t.steps.flatMap(s=>[s.actor,s.heading,journeys.sites[s.site].name,journeys.sites[s.site].modern]))]
  }))};
  const personNames=Object.fromEntries(names.map(p=>[p.id,p.name]));
  for(const v of Object.values(periods))v.personNames=Object.fromEntries([...new Set(v.events.flatMap(e=>e.people))].map(id=>[id,personNames[id]]));
  journeys.personNames=Object.fromEntries([...new Set(journeys.topics.flatMap(t=>[...t.people,...t.steps.flatMap(s=>s.people||[])]))].map(id=>[id,personNames[id]]));
  return {directory,profiles,places};
}

// The catalogue stays light. A route loads only its narrative and the periods it uses.
export function splitJourneys(j,pack){
  pack('text',Object.fromEntries(j.topics.map(t=>[t.id,t.steps.map(s=>s.story)])));
  const topics=j.topics.map(t=>{
    pack('topic-'+t.id,t);
    return {id:t.id,title:t.title,tag:t.tag,intro:t.intro,categories:t.categories,volumes:t.volumes,
      people:t.people,steps:t.steps.map(({volume,year,site,actor,heading,approx,date,people})=>({volume,year,site,actor,heading,approx,date,people}))};
  });
  const periods={};
  for(const [k,v] of Object.entries(j.periods)){
    periods[k]={title:v.title};pack('period-'+k,v);
  }
  return {...j,topics,periods};
}
