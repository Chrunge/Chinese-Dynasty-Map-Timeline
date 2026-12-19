import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kinds,validateHistory} from '../../tools/build/history.mjs';

import {compareFoundation} from '../../tools/validate/shared.mjs';
import {openFoundation} from '../../tools/build/foundation.mjs';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmdirSync,unlinkSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import time from '../../src/domain/period.js';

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
  assert.deepEqual(kinds.map(k=>tables[k].size),[668,126,721,458,69,768,673]);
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
test('共享原件、发布清单和构建包必须相符',t=>{
  const root=mkdtempSync(join(tmpdir(),'shjn-core-'));
  const asset=join(root,'dist/history-core.json'),manifest=join(root,'dist/release.json'),input=join(root,'data/book.json');
  t.after(()=>{
    for(const file of [asset,manifest,input])unlinkSync(file);
    for(const dir of ['data','dist'])rmdirSync(join(root,dir));
    rmdirSync(root);
  });
  mkdirSync(join(root,'dist'));mkdirSync(join(root,'data'));
  const digest=value=>createHash('sha256').update(value).digest('hex');
  const text=JSON.stringify({schema:1,axis:'bce-axis',inputs:{'data/book.json':digest('{}\n')}});
  writeFileSync(input,'{}\r\n');writeFileSync(asset,text);
  writeFileSync(manifest,JSON.stringify({assets:{'history-core.json':digest(text)}}));
  assert.equal(openFoundation(root).schema,1);
  writeFileSync(input,'[1]');
  assert.throws(()=>openFoundation(root),/请先重建/);
  writeFileSync(asset,text+' ');
  assert.throws(()=>openFoundation(root),/发布清单不一致/);
});

test('逐条核对两站，注入错误的身份、纪年、地点或来源均会被拒绝',()=>{
  const {windows,...report}=compareFoundation(tables);
  assert.deepEqual(report,{polities:118,rulers:847,events:236,people:713,activities:259,stages:263,places:495,sources:423});
  assert.equal(windows.length,6);
  function changed(kind,id,modify){
    const rows=new Map(tables[kind]),r=structuredClone(rows.get(id));
    modify(r);rows.set(id,r);
    return ()=>compareFoundation({...tables,[kind]:rows});
  }
  assert.throws(changed('events','spring/e49',r=>r.year++),/纪年/);
  assert.throws(changed('people','person-099',r=>r.title='他人'),/异名/);
  assert.throws(changed('polities','jin',r=>r.spans.at(-1).end++),/重新核对/);
  assert.throws(changed('places','qh-067',r=>r.xy[0]++),/坐标/);
  assert.throws(changed('sources','timeline/tk-source-sgz-54',r=>r.url=''),/tk-source-sgz-54/);
});

test('交接年、改国号、官职与跨卷人物保留各自含义',()=>{
  const at=(book,y)=>{
    const code=['territory','data'].map(k=>readFileSync('dist/'+book+'.'+k+'.js','utf8')).join('\n');
    return time.westPeriod(runInNewContext(code+'\natlas'),y).active;
  };
  assert(tables.people.get('map-chonger').links.some(([kind,id])=>kind==='polities'&&id==='jin'));
  assert.match(at('spring',573).get('jin').king,/晋厉公、晋悼公/);
  assert.match(at('three-kingdoms',1-198).get('eastern-han').king,/献帝/);
  assert.doesNotMatch(at('three-kingdoms',1-198).get('eastern-han').king,/曹操|孙策|孙权|刘备/);
  for(const [book,id,lost,restored] of [['sui-tang','tang',690,705],['wei-jin-nan-bei','western-qin',400,409]]){
    assert(at(book,2-lost).has(id));
    assert(!at(book,1-lost).has(id));
    assert(at(book,1-restored).has(id));
  }
  assert(tables.polities.get('later-liang-lu').spans[0].rulers.some(r=>r.name.includes('吕光')));
  for(const id of ['tk-person-zhuge-liang','tk-person-lu-su']){
    assert(tables.events.get('qin-han/liu-qh-067-ce208').links.some(([k,key])=>k==='people'&&key===id));
  }
  assert.match(tables.sources.get('domains/xiyu').title,/新疆/);
  assert.match(tables.sources.get('gazetteer/xiyu').title,/西域传/);
  assert.equal(tables.people.get('person-053').stages[3].eventId,'war/e90');
  for(const p of tables.people.values())assert(p.links.some(([kind])=>kind==='sources'),p.title);
});
