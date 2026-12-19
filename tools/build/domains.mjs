import assert from 'node:assert/strict';
import {json} from './volume.mjs';
import time from '../../src/domain/period.js';

// The source table uses signed historical years without a year zero.
const axis=y=>time.toAxis({era:y<0?'BCE':'CE',year:Math.abs(y)});
function sourceTables(){
  const main=json('domains'),extra=json('frontiers');
  for(const key of ['references','regions']){
    for(const [id,value] of Object.entries(extra[key])){
      assert(!main[key][id],'重复疆域数据 '+id);
      main[key][id]=value;
    }
  }
  main.entries.push(...extra.entries);
  return main;
}
export function attachDomains(periods,table=sourceTables()){
  const {references,regions,entries}=table;
  const point=xy=>Array.isArray(xy)&&xy.length===2&&xy.every(Number.isFinite)&&
    xy[0]>=60&&xy[0]<=150&&xy[1]>=0&&xy[1]<=60;
  for(const row of entries){
    const {volume,from,to,state,kind,name,xy,note,sources,areas}=row;
    const v=periods[volume],start=axis(from),end=axis(to);
    assert(v&&!v.west&&v.start>=start&&start>=end&&end>=v.last,name+' 年代');
    assert(['seat','office','range','contact','map','line','contested','indirect','neighbor'].includes(kind)&&name&&note&&point(xy),name+' 标注');
    assert(kind!=='contact'||(!state&&!areas.length),name+' 不得把交往画成管辖');
    if(row.label)assert(kind==='map'&&point(row.label),name+' 政权标注位置无效');
    if(kind==='contested')assert(!state&&areas.length,name+' 争夺地不可指定单一归属');
    if(kind==='indirect')assert(!areas.length,name+' 羁縻点不可外推辖区');
    assert(!['range','map','line'].includes(kind)||areas.length,name+' 缺少地理范围');
    if(state){
      const s=v.states.find(p=>p.id===state);
      assert(s&&s.start>=start&&s.fall<end&&!s.interruptions?.some(i=>i.start>=end&&i.end<=start),name+' 政权或起止年不符');
    }
    const out=v.domains??={entries:[],references:{},regions:{}};
    assert(sources.length,name+' 缺少出处');
    for(const key of sources){
      const [title,url]=references[key]||[];
      assert(title&&/^https:\/\/(www\.gov\.cn|www\.chnmuseum\.cn|book\.pep\.com\.cn|www\.edb\.gov\.hk)\//.test(url),name+' 出处无效');
      out.references[key]=references[key];
    }
    for(const id of areas){
      const ring=regions[id];
      assert(ring?.length>=3&&ring.every(point),name+' 范围缺失');
      out.regions[id]=ring;
    }
    out.entries.push({start,end,state,kind,name,xy,note,sources,areas,label:row.label,basis:row.basis||''});
  }
}
