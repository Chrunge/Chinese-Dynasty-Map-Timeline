// The sibling timeline is needed only to update the checked-in chronology.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file=process.argv.slice(2).find(arg=>arg!=='--check')||'../02-中国朝代时间线/data/atlas.json';
const db=JSON.parse(readFileSync(file,'utf8'));
const {start,end,polityIds}=db.periods.find(p=>p.id==='west');
assert.deepEqual([start,end],[1046,771]);
const states=db.states.filter(p=>polityIds.includes(p.id))
  .map(({id,name,start})=>({id,name,start}));
const rulers=db.rulers.filter(r=>polityIds.includes(r.stateId)&&r.start>=end-1&&r.end<=start)
  .map(({stateId,id,name,start,end,approx})=>({stateId,id,name,start,end,approx}));
const events=db.events.filter(e=>e.year>=end-1&&e.year<=start)
  .map(({id,name,year,approx,sourceIds})=>({id,name,year,approx,sourceIds}));
const sources=db.sources.filter(s=>events.some(e=>e.sourceIds.includes(s.id)))
  .map(({id,title,url})=>({id,title,url}));
assert.ok(events.every(e=>e.sourceIds.every(s=>sources.some(t=>t.id===s))));
assert.ok(rulers.some(r=>r.id==='zhou-r10'&&r.name==='共和行政'));
function save(name,data){
  const snapshot=JSON.stringify(data,null,2)+'\n';
  const path='data/events/snapshots/'+name+'-timeline.json';
  if(process.argv.includes('--check')){
    assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),snapshot);
  }else writeFileSync(path,snapshot);
}
save('west',{start,end,states,rulers,events,sources});
const east=db.periods.find(p=>p.id==='all');
const spring=db.periods.find(p=>p.id==='spring');
const war=db.periods.find(p=>p.id==='war');
assert.deepEqual([spring.start,spring.end,war.start,war.end,east.end],[770,476,475,256,221]);
const resolve=e=>e.year??db.rulers.find(r=>r.id===e.yearRef.rulerId).chronology[e.yearRef.field];
const history=db.events.filter(e=>/^e\d+$/.test(e.id)&&resolve(e)<=spring.start&&resolve(e)>=east.end)
 .map(e=>({id:e.id,name:e.name,year:resolve(e),approx:e.approx,sourceIds:e.sourceIds,
   kind:e.kind,story:[e.narrative.process,e.narrative.impact]}));
const eastern={
 states:db.states.filter(p=>east.polityIds.includes(p.id)).map(({id,name,start,end,interruptions})=>({id,name,start,end,interruptions})),
 rulers:db.rulers.filter(r=>east.polityIds.includes(r.stateId)&&r.end<=spring.start&&r.start>=east.end)
   .map(({id,stateId,name,start,end,approx})=>({id,stateId,name,start,end,approx})),
 events:history,
 sources:db.sources.filter(s=>history.some(e=>e.sourceIds.includes(s.id))).map(({id,title,url})=>({id,title,url}))
};
assert(history.every(e=>e.sourceIds.every(id=>eastern.sources.some(s=>s.id===id))));
save('east',eastern);
console.log('西周 '+events.length+' 项，春秋与战国 '+history.length+' 项，前770年东迁为共用节点。');
