import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {easternAtlas} from '../../tools/build/east-data.mjs';
const read=file=>readFileSync(file,'utf8');
const base=JSON.parse(read('data/topics/atlas.json')),geo=JSON.parse(read('data/geography/geography.json'));
const volumes=['spring','war'].map(v=>JSON.parse(JSON.stringify(easternAtlas(v,base,geo))));
const atYear=vm.runInNewContext(read('src/domain/period.js')+'\nwestPeriod');
const at=y=>atYear(volumes[y>=476?0:1],y);
const loc=(y,id)=>at(y).active.get(id)?.city;
const owner=(y,region)=>[...at(y).active].find(([,p])=>p.lands.some(r=>r.name===region))?.[0];
test('两篇逐年衔接，君主与分期不空缺，每块着色土地都有当年的归属',()=>{
  for(let y=770;y>=221;y--){
    const a=at(y);
    assert.ok(a.phase&&a.kings.length,'纪年 '+y);
    for(const area of volumes[0].areas){
      const id=area.owners.findLast(([date])=>date>=y)?.[1];
      if(id&&id!=='-')assert(a.active.has(id),y+' '+area.name+' '+id);
    }
    for(const p of a.active.values())assert(p.city&&p.info&&p.modern);
  }
  assert.equal(volumes.flatMap(a=>a.events).filter(e=>e.original).length,96);
  assert.equal(at(573).events[0].key,'e34');
  assert.equal(at(246).events[0].key,'e96');
  assert.equal(at(256).kings[0].name,'周赧王');
  assert.equal(at(255).kings[0].name,'秦昭襄王');
});
test('春秋迁都、失国复国与兼并可回拨',()=>{
  assert.equal(loc(660,'wei'),'朝歌');
  assert.equal(loc(658,'wei'),'楚丘');
  assert.equal(loc(629,'wei'),'帝丘');
  assert.equal(loc(585,'jin'),'新田');
  assert.equal(loc(531,'chen'),undefined);
  assert.equal(loc(531,'cai'),undefined);
  assert.equal(loc(529,'cai'),'新蔡');
  assert.equal(loc(529,'chen'),'宛丘');
  assert.equal(owner(487,'曹地'),'song');
  assert.equal(owner(479,'陈地'),'chu');
});
test('晋的分立、齐燕攻守、巴蜀归秦、楚都东迁和最后六国',()=>{
  assert.equal(loc(454,'zhao'),undefined);
  assert.equal(loc(453,'zhao'),'晋阳');
  assert.equal(loc(403,'jin'),'新田');
  assert.equal(loc(376,'jin'),undefined);
  assert.equal(owner(316,'蜀地'),'qin');
  assert.equal(loc(313,'yan'),undefined);
  assert.equal(loc(284,'qi'),'莒');
  assert.equal(loc(279,'qi'),'临淄');
  assert.equal(loc(278,'chu'),'陈');
  assert.equal(loc(241,'chu'),'寿春');
  assert.equal(loc(228,'zhao'),'代');
  assert.equal(loc(226,'yan'),'襄平');
  assert.equal(loc(222,'zhao'),undefined);
  assert.deepEqual([...at(221).active.keys()].sort(),['qin','wei']);
  assert.equal(owner(221,'齐地'),'qin');
});
