import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {westernAtlas} from '../../tools/build/west-data.mjs';
const read=file=>readFileSync(file,'utf8');
const west=JSON.parse(JSON.stringify(westernAtlas(JSON.parse(read('data/topics/atlas.json')),JSON.parse(read('data/geography/geography.json')))));
const {westPeriod,westYear}=vm.runInNewContext(read('src/domain/period.js')+'\n;({westPeriod,westYear})');
const at=year=>westPeriod(west,year);
test('从克商到东迁逐年都有对应王世，封国按资料起点出现',()=>{
  for(let year=1046;year>=770;year--){
    const {kings,active,events}=at(year);
    assert.equal(kings.length,year===922?2:1);
    for(const k of kings)assert.ok(west.notes[west.royals.indexOf(k)]);
    for(const s of west.states)assert.equal(active.has(s.id),year<=s.start);
    for(const e of events)assert.ok(e.ids.every(id=>active.has(id)));
  }
  for(const y of [769,1047,900.5,NaN])assert.throws(()=>at(y));
});
test('王位相接、共和、约年与东周开端',()=>{
  assert.equal(at(922).kings.map(k=>k.name).join('、'),'周穆王、周共王');
  assert.equal(westYear(842),'约前842年');
  assert.equal(westYear(841),'前841年');
  assert.equal(at(841).kings[0].name,'共和行政');
  assert.equal(at(828).kings[0].name,'共和行政');
  assert.equal(at(827).kings[0].name,'周宣王');
  assert.equal(at(771).active.get('zhou').city,'丰镐');
  assert.equal(at(770).active.get('zhou').city,'洛邑');
  assert.equal(at(1046).active.get('zhou').city,'丰镐');
});
test('同年事件保留原有标识，补入节点单独记录',()=>{
  assert.equal(west.events.filter(e=>e.original).length,10);
  assert.equal(west.events.filter(e=>!e.original).length,8);
  assert.equal(at(1042).events.map(e=>e.key).join(','),'e1,e2');
  assert.equal(at(1000).events.length,0);
});
test('早期封国中心与春秋图分开，薄姑和临淄可以回拨',()=>{
  assert.equal(at(1046).active.get('yan').city,'琉璃河');
  assert.equal(at(1040).active.get('wei').city,'朝歌');
  assert.equal(at(890).active.get('qin').city,'秦邑');
  assert.equal(at(860).active.get('qi').city,'薄姑');
  assert.equal(at(859).active.get('qi').city,'临淄');
  assert.equal(at(863).active.get('qi').city,'营丘');
  assert.ok(at(806).active.get('zheng').xy[0]<111);
  assert.ok(at(841).sites.some(s=>s[0]==='彘'));
});

test('西周另列邢、应、南申与关中西部的分期变化',()=>{
  assert(!at(1021).active.has('xing'));
  assert(at(1020).active.has('ying'));
  assert(!at(828).active.has('shen'));
  assert(at(827).active.has('shen'));
  assert.equal(at(770).active.get('qin').lands.length,2);
  assert.equal(west.fiefs.song[0],'先代之后');
});
