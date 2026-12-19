import assert from 'node:assert/strict';
import {core,datasetFor} from '../build/foundation.mjs';
import {windows,mapEnd,exceptionFor} from '../build/coverage.mjs';

export function compareFoundation(tables,source=core){
  const report={polities:0,windows:[],rulers:0,events:0,people:0,activities:0,stages:0,places:0,sources:0};
  for(const [key,b] of Object.entries(source.books)){
    if(key==='xia-shang')continue;
    const inBook=r=>datasetFor(r.volume)===key;
    const rulers=new Map();
    const profileSources=ids=>ids.map(id=>(key==='zhou'?'atlas':key)+'/'+id);
    for(const p of tables.polities.values())for(const s of p.spans.filter(inBook)){
      for(const ruler of s.rulers){
        if(ruler.personId)assert(p.links.some(([k,id])=>k==='people'&&id===ruler.personId),ruler.id+' 任期未关联人物');
        rulers.set(ruler.id,ruler);
      }
    }
    for(const p of b.states){
      const row=tables.polities.get(p.uid),spans=row?.spans.filter(inBook);
      assert(spans?.length,key+' 无对应政权 '+p.id);
      const start=Math.min(b.start,p.start,key==='qin-han'?221:Infinity),end=Math.max(b.last,p.end);
      const first=Math.max(...spans.map(s=>s.start)),last=Math.min(...spans.map(s=>s.end));
      const exception=exceptionFor(key,p.id);
      const period=row.chronologies.find(c=>c.book===key);
      assert(period&&period.id===p.id&&period.start===p.start&&period.end===p.end&&period.name===p.name,key+' 政权原始纪年 '+p.id);
      const gap=source.extensions.gaps.find(g=>g.book===key&&g.id===p.id);
      const gaps=gap?[{start:1-gap.lost,end:2-gap.restored}]:p.interruptions;
      for(const s of spans)assert.deepEqual(s.interruptions,gaps,key+' 政权中断期 '+p.id);
      if(exception){
        assert.deepEqual([start,end,first,last],exception.slice(2,6),key+'/'+p.id+' 需重新核对两种纪年');
        report.windows.push({book:key,id:p.id,reason:exception[6]});
      }else assert(start===first&&last===mapEnd(key,b,p),key+' 政权起止不一致 '+p.id);
      report.polities++;
    }
    for(const r of b.rulers){
      if(key==='qin-han'&&r.end>221)continue;
      const actual=rulers.get(r.id);
      assert(actual,key+' 遗漏任期 '+r.id);
      assert.deepEqual(actual.sourceIds,r.sourceIds,r.id+' 任期出处');
      for(const f of ['start','end','accession','contextual','personId'])assert.equal(actual[f],r[f],key+'/'+r.id+' '+f);
      assert.equal(actual.timelineId||actual.stateId,r.stateId,r.id+' 关联政权');
      report.rulers++;
    }
    for(const e of b.events){
      if(key==='qin-han'&&e.year>221)continue;
      const row=tables.events.get(e.uid),ref=key+'/'+e.id;
      assert(row&&row.year===e.year,ref+' 纪年');
      const accounts=row.accounts.filter(a=>a.shared===ref);
      assert(accounts.length&&accounts.every(a=>a.siteId===e.site),ref+' 地点');
      for(const id of e.participants)assert(row.links.some(([k,t])=>k==='people'&&id===t),ref+' 遗漏人物 '+id);
      for(const id of e.sourceIds)assert(row.links.some(([k,t])=>k==='sources'&&t==='timeline/'+id),ref+' 遗漏史源 '+id);
      report.events++;
    }
    for(const field of ['activities','stages'])for(const entry of b[field]){
      const actual=tables.people.get(entry.person)?.[field].find(a=>a.id===entry.id&&datasetFor(a.book)===key);
      assert(actual&&actual.year===entry.year&&actual.approx===entry.approx&&actual.episode===entry.episode&&actual.entry===entry.entry&&actual.text===entry.text,entry.id+' 履历');
      assert.deepEqual(actual.sources,profileSources(entry.sourceIds),entry.id+' 履历出处');
      if(entry.entry){
        const event=b.events.find(e=>e.id===entry.entry);
        assert(event,entry.id+' 所引史事缺失');
        if(event.site)assert.equal(actual.eventId,event.uid,entry.id+' 史事关联');
      }
      report[field]++;
    }
  }
  assert.equal(report.windows.length,windows.length,'分期例外未完全匹配');
  for(const [id,p] of Object.entries(source.people)){
    const records=p.records.filter(r=>r.book!=='xia-shang');
    if(!records.length)continue;
    const actual=tables.people.get(id);
    assert(actual&&actual.title===p.name&&p.aliases.every(x=>actual.aliases.includes(x)),id+' 人物或异名不一致');
    for(const r of records){
      const profile=actual.records.find(s=>datasetFor(s.book)===r.book&&r.role===s.role&&r.summary===s.summary);
      assert(profile,id+' 人物小传');
      assert.deepEqual(profile.sources,r.sourceIds.map(x=>(r.book==='zhou'?'atlas':r.book)+'/'+x),id+' 小传出处');
    }
    report.people++;
  }
  for(const [id,p] of Object.entries(source.places)){
    const actual=tables.places.get(id);
    assert(actual&&actual.title===p.name&&p.modern===actual.modern,id+' 地名');
    assert.deepEqual(actual.xy,p.xy,id+' 坐标');
    report.places++;
  }
  for(const [id,s] of tables.sources){
    if(!id.startsWith('timeline/'))continue;
    assert.equal(s.url,source.sources[id.slice(9)]?.url,id);
    report.sources++;
  }
  return report;
}
