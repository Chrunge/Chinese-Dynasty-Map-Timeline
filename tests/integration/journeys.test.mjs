import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {easternAtlas} from '../../tools/east-data.mjs';
import {westernAtlas} from '../../tools/west-data.mjs';
import {journeyAtlas} from '../../tools/journeys.mjs';

const json=name=>JSON.parse(readFileSync('data/'+name+'.json','utf8'));
const base=json('atlas'),geo=json('geography');
const periods=['spring','war'].map(v=>easternAtlas(v,base,geo));
const {topics,categories}=journeyAtlas({west:westernAtlas(base,geo),spring:periods[0],war:periods[1]},geo,json('landscape'));
const topic=id=>topics.find(t=>t.id===id);
test('原有六篇行迹与年表的地点、人物和次序',()=>{
  assert.equal(topics.slice(0,6).flatMap(t=>t.steps).length,62);
  const c=topic('confucius').steps;
  assert.equal(c[0].site,c.at(-1).site);
  assert.equal(c.filter(s=>s.site==='diqiu').length,4);
  assert.equal(topic('chonger').steps.at(-1).event,'e24');
  assert.deepEqual(topic('guiling').steps.filter(s=>s.event).map(s=>s.year),[354,353]);
  assert.equal(topic('yanqi').steps.at(-1).site,'linzi');
});
test('区分河内征发与邯郸之围，王翦和王贲的行迹分列',()=>{
  const t=topic('changping');
  assert.deepEqual(t.steps.slice(4,7).map(s=>s.actor),['秦昭襄王','河内民众','王陵、王龁']);
  assert(!t.links.some(([a,b])=>[a,b].some(n=>t.steps[n-1].site==='handan')));
  const u=topic('unification');
  assert.equal(u.steps[0].actor,'内史腾');
  assert.equal(u.steps.at(-1).event,'e104');
  for(const [a,b,k] of u.links){
    assert(![a,b].some(i=>u.steps[i-1].actor.includes(u.tracks[1-k])));
  }
});
test('七类主题收录十二篇新增专题，原有站次保留',()=>{
 assert.equal(categories.length,7);
 assert(categories.every(c=>topics.some(t=>t.categories.includes(c))));
 assert.equal(topics.length,18);
 assert.deepEqual(topics.slice(6).map(t=>t.id),'A01 A02 A03 A06 A09 A10 B01 B02 B09 B15 B16 B27'.split(' '));
 assert.equal(topics.slice(6).flatMap(t=>t.steps).length,82);
 assert.equal(topic('B01').steps[2].event,'e0');
 assert.equal(topic('B02').steps.at(-1).event,'luoyi');
 assert.equal(topic('A10').steps[3].volume,'war');
 assert.deepEqual(topic('B16').volumes,['spring','war']);
 assert.equal(topic('A01').steps[3].kind,'后世传说');
 assert.equal(topic('A06').steps[3].source,'jiuzhang');
 assert.equal(topic('B27').steps.at(-1).event,'e92');
 assert.deepEqual(topics.filter(t=>t.steps.some(s=>s.event==='e45')).map(t=>t.id),['A01','B15']);
});
