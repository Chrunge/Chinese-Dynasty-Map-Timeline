import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kinds,validateHistory} from '../../tools/build/history.mjs';

const tables={};
for(const kind of kinds){
  const script=readFileSync('dist/history/'+kind+'.js','utf8');
  const prefix='registerPack("db-'+kind+'",';
  assert(script.startsWith(prefix)&&script.trim().endsWith(');'));
  const rows=JSON.parse(script.trim().slice(prefix.length,-2));
  tables[kind]=new Map(rows.map(row=>[row.id,row]));
  assert.equal(tables[kind].size,rows.length);
}
test('七库可独立加载，全部关联有目标，区域与疆界分开计数',()=>{
  validateHistory(tables);
  assert.deepEqual(kinds.map(k=>tables[k].size),[668,126,715,458,69,769,1542]);
  const sketches=[...tables.territories.values()].filter(r=>!['activity','fief'].includes(r.kind));
  assert.equal(sketches.length,101);
  assert(!tables.territories.has('spring/area/中山'));
  assert(tables.territories.has('war/area/中山'));
  const missing=new Map(tables.people);
  missing.delete('person-099');
  assert.throws(()=>validateHistory({...tables,people:missing}),/people\/person-099/);
});
test('跨卷同号分开、同一事件合并，保留卷内地址',()=>{
  for(const [id,volumes] of [['cao-state',['west','spring']],['cao-cao',['qin-han','three-kingdoms']],
    ['chengjia',['qin-han']],['shu-han',['three-kingdoms']]]){
    assert.deepEqual(tables.polities.get(id).spans.map(s=>s.volume),volumes);
  }
  assert.equal(tables.polities.get('later-liang-lu').title,'后凉');
  assert.equal(tables.polities.get('later-liang').title,'后梁');
  assert.equal(tables.territories.get('war/area/曹地').owners[0][1],'song');
  const battle=tables.events.get('qin-han/liu-qh-067-ce208');
  assert.equal(battle.title,'赤壁之战');
  assert.deepEqual(battle.accounts.map(a=>a.volume),['qin-han','three-kingdoms']);
  assert(battle.links.some(([k,id])=>k==='polities'&&id==='cao-cao'));
  assert(battle.links.some(([k,id])=>k==='topics'&&id==='TK01'));
});
test('专题可追到人物、地名、事件与史源',()=>{
  const topic=tables.topics.get('confucius');
  for(const [kind,id] of Object.entries({people:'person-099',places:'qufu',events:'spring/e49',sources:'topics/47'})){
    assert(topic.links.some(([k,key])=>k===kind&&key===id));
  }
});
