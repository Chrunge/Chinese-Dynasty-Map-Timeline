import assert from 'node:assert/strict';
import {json} from './volume.mjs';
import time from '../src/west-period.js';

// The source table uses signed historical years without a year zero.
const axis=y=>time.toAxis({era:y<0?'BCE':'CE',year:Math.abs(y)});
export function attachDomains(periods,table=json('domains')){
  const {references,regions,entries}=table;
  const point=xy=>Array.isArray(xy)&&xy.length===2&&xy.every(Number.isFinite)&&
    xy[0]>=60&&xy[0]<=150&&xy[1]>=0&&xy[1]<=60;
  for(const row of entries){
    const {volume,from,to,state,kind,name,xy,note,sources,areas}=row;
    const v=periods[volume],start=axis(from),end=axis(to);
    assert(v&&!v.west&&v.start>=start&&start>=end&&end>=v.last,name+' 年代');
    assert(['seat','office','range','contact','map','line'].includes(kind)&&name&&note&&point(xy),name+' 标注');
    assert(kind!=='contact'||(!state&&!areas.length),name+' 不得把交往画成管辖');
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
    out.entries.push({start,end,state,kind,name,xy,note,sources,areas});
  }
}
