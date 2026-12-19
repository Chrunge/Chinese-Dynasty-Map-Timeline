// Only refresh uses the neighbouring timeline. Offline builds read the local snapshot.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import time from '../../src/domain/period.js';
const args=process.argv.slice(2);
const path=args.find(a=>a!=='--check')||'../02-中国朝代时间线/data/qin-han.json';
const db=JSON.parse(readFileSync(path,'utf8'));
const {toAxis}=time;
const rulers=db.tenures.filter(t=>toAxis(t.end)<=221).map(t=>({
  id:t.id,name:t.name,stateId:t.polityId,start:toAxis(t.start),end:toAxis(t.end),sourceIds:t.sourceIds
}));
const events=db.events.map(({id,name,kind,year,yearRef,sourceIds})=>{
  const date=year??db.tenures.find(t=>t.id===yearRef.tenureId)?.chronology[yearRef.field];
  return {id,name,kind,year:toAxis(date),sourceIds};
}).filter(e=>e.year<=221);
const used=new Set([...events,...rulers].flatMap(e=>e.sourceIds));
const sources=db.sources.filter(s=>used.has(s.id)).map(({id,title,url})=>({id,title,url}));
assert.equal(sources.length,used.size);
const file='data/events/snapshots/qin-han-timeline.json',contents=JSON.stringify({rulers,events,sources},null,2)+'\n';
if(args.includes('--check'))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),contents,'秦汉纪年快照需要更新');
else writeFileSync(file,contents);
console.log('秦汉纪年 · '+rulers.length+' 条任期、'+events.length+' 项史事、'+sources.length+' 条史源');
