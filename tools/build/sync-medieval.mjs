import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import time from '../../src/domain/period.js';
const args=process.argv.slice(2);
const dir=args.find(a=>a!=='--check')||'../02-中国朝代时间线/data';
const files=JSON.parse(readFileSync('data/polities/volumes.json','utf8')).filter(v=>v.adapter==='medieval').map(v=>v.volume);
for(const id of files){
  const db=JSON.parse(readFileSync(join(dir,id+'.json'),'utf8'));
  const year=time.toAxis;
  const rulers=db.tenures.map(t=>({id:t.id,name:t.name,stateId:t.polityId,start:year(t.start),end:year(t.end),sourceIds:t.sourceIds}));
  const events=db.events.map(({id,name,kind,year:date,yearRef,sourceIds})=>{
    date??=db.tenures.find(t=>t.id===yearRef.tenureId)?.chronology[yearRef.field];
    return {id,name,kind,year:year(date),sourceIds};
  });
  const used=new Set([...rulers,...events].flatMap(t=>t.sourceIds));
  const sources=db.sources.filter(s=>used.has(s.id)).map(({id,title,url})=>({id,title,url}));
  assert.equal(used.size,sources.length,id);
  const book={start:year(db.timeline.start),last:year(db.timeline.end),rulers,events,sources};
  const path='data/events/snapshots/'+id+'-timeline.json';
  const content=JSON.stringify(book,null,2)+'\n';
  if(args.includes('--check'))assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),content,id+' 纪年快照需要更新');
  else writeFileSync(path,content);
  console.log(id,rulers.length+' 条任期',events.length+' 条史事',sources.length+' 项史源');
}
