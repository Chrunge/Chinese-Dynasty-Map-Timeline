import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import time from '../src/west-period.js';
export const json=file=>JSON.parse(readFileSync('data/'+file+'.json','utf8'));
export function date(value){
  assert(/^(前|公元)[1-9]\d*年?$/.test(value),'缺少纪年 '+value);
  const axis=time.parseYear(value);
  assert(axis!=null,value);
  return axis;
}
export function references(){
  return Object.fromEntries(Object.entries(json('historical-sources')).map(([id,[title,path]])=>{
    assert(title&&path&&!/[<>" ]/.test(path),id);
    return [id,{id,title,url:'https://zh.wikisource.org/zh-hans/'+path}];
  }));
}
export function gazetteer(geo,refs){
  const sites=new Map();
  for(const row of json('gazetteer')){
    const {id,xy,modern,source,name,now,aliases}=row;
    assert(id&&name&&now&&!sites.has(id)&&refs[source]&&Array.isArray(aliases),id);
    assert(geo.cities.some(([city])=>city===modern),modern);
    checkXY(xy);
    const start=date(row.start),end=date(row.end);
    assert(start>=end,id);
    sites.set(id,{...row,start,end});
  }
  return sites;
}
function checkXY(xy){
  assert(xy.length===2&&xy.every(Number.isFinite)&&xy[0]>=67&&xy[0]<=145&&xy[1]>=1&&xy[1]<=55,'地图范围 '+xy);
}
// Run the same rules as the reader. Every owner must exist in the displayed year.
export function validateVolume(v){
  const ids=new Set(v.states.map(p=>p.id));
  assert.equal(ids.size,v.states.length);
  const sources=new Set(v.sources.map(s=>s.id));
  assert.equal(sources.size,v.sources.length,v.title+' 重复史源');
  const entries=new Map((v.register||[]).map(s=>[s.id,s]));
  for(const r of v.rulers)if(r.sourceIds)assert(r.sourceIds.every(k=>sources.has(k)),r.id);
  for(const s of v.states)assert(Number.isInteger(s.start)&&(s.fall==null||s.start>s.fall),s.id);
  const eventKeys=new Set();
  for(const e of v.events){
    assert(!eventKeys.has(e.key)&&e.ids.every(id=>ids.has(id))&&e.year<=v.start&&e.year>=v.last,e.key);
    eventKeys.add(e.key);
    checkXY(e.xy);
    if(e.sourceIds)assert(e.sourceIds.length&&e.sourceIds.every(k=>sources.has(k)),e.key);
    if(e.original)assert(e.original.sourceIds?.length&&e.original.sourceIds.every(k=>sources.has(k)),e.key);
  }
  for(const a of v.areas||[]){
    assert(a.points.length>=3&&a.owners.length,a.name);
    a.points.forEach(checkXY);
    a.owners.forEach(([year,id],i)=>assert(Number.isInteger(year)&&(!i||year<a.owners[i-1][0])&&(id==='-'||ids.has(id)||year>v.start||year<v.last),a.name+' '+id));
  }
  for(let year=v.start;year>=v.last;year--){
    const p=time.westPeriod(v,year);
    assert(p.kings.length&&(!v.phases||v.phases.filter(t=>year<=t.start&&year>=t.end).length===1),v.title+year);
    for(const a of v.areas||[]){
      const owner=a.owners.findLast(([d])=>d>=year)?.[1];
      if(owner&&owner!=='-')assert(p.active.has(owner),year+' '+a.name+' '+owner);
    }
    for(const state of p.active.values()){
      if(state.site){
        const site=entries.get(state.site);
        assert(site&&site.start>=year&&year>=site.end,state.name+' 地名与年代不合 '+year);
      }
      checkXY(state.xy);checkXY(state.label);
      assert(state.basis&&state.city&&state.modern,state.name);
    }
  }
  return v;
}
