import test from 'node:test';
import assert from 'node:assert/strict';
import time from '../../src/domain/period.js';
import {chronologyAtlas} from '../../tools/build/han-data.mjs';
import {date,json,validateVolume} from '../../tools/build/volume.mjs';
import {addModern} from '../../tools/build/medieval.mjs';
import {journeyAtlas} from '../../tools/build/journeys.mjs';
import {easternAtlas} from '../../tools/build/east-data.mjs';
import {westernAtlas} from '../../tools/build/west-data.mjs';

const base=json('atlas'),geo=addModern(json('geography'));
const h=chronologyAtlas('qin-han',base,geo);
const year=d=>time.westPeriod(h,date(d));
const owner=(d,name)=>[...year(d).active.values()].find(p=>p.lands.some(r=>r.name===name))?.id;
test('纪年转换可往返，年份没有公元零年',()=>{
  for(let a=1046;a>=-1839;a--){
    assert.equal(time.parseYear(time.yearParam(a),'BCE'),a);
    assert.equal(time.parseYear(time.westYear(a)),a);
  }
  assert.equal(time.parseYear('公元前1年')-time.parseYear('公元1年'),1);
  assert.equal(time.parseYear('CE1'),0);
  for(const q of ['0','公元0年','前0年','-2','2.5',''])assert.equal(time.parseYear(q),null);
  assert.throws(()=>date('220'));
  assert.throws(()=>time.toAxis({era:'CE',year:0}));
});
test('秦汉 441 年连续，史事、君主、地名、地块都能定位',()=>{
  validateVolume(h);
  assert.equal(h.start-h.last+1,441);
  assert.equal(h.events.length,45);
  assert.equal(h.register.length,101);
  assert.equal(h.events.filter(e=>e.original).length,26);
  assert.equal(year('前202').events.length,2);
  assert.equal(year('公元1').kings[0].name,'汉平帝刘衎');
  assert.equal(year('公元220').active.get('cao').name,'魏');
  assert.throws(()=>year('公元221'));
});
test('迁都、易名与多个政权并立',()=>{
  const city=(d,k)=>year(d).active.get(k)?.city;
  assert.equal(city('前206','western-han'),'南郑');
  assert.equal(city('前202','western-han'),'长安');
  assert.equal(city('公元9','xin'),'常安');
  assert.equal(city('公元24','gengshi-han'),'长安');
  assert.equal(city('公元25','eastern-han'),'洛阳');
  assert.equal(city('公元190','eastern-han'),'长安');
  assert.equal(city('公元196','eastern-han'),'许');
  assert.equal(city('公元208','cao'),'邺');
  assert.equal(city('公元208','liu'),'江陵');
  assert.equal(city('公元208','sun'),'吴');
});
test('地区变化可回拨，退出着色的地区留空',()=>{
  assert.equal(owner('前122','河西'),'xiongnu');
  assert.equal(owner('前121','河西'),'western-han');
  assert.equal(owner('前112','岭南'),'nanyue');
  assert.equal(owner('前111','岭南'),'western-han');
  assert.equal(owner('公元35','蜀郡'),'shu-han');
  assert.equal(owner('公元36','蜀郡'),'eastern-han');
  assert.equal(owner('公元91','阴山以北'),undefined);
  assert.equal(owner('公元219','汉中'),'liu');
});
test('四卷交界、跨公元专题与旧链接',()=>{
  const books={west:westernAtlas(base,geo),spring:easternAtlas('spring',base,geo),war:easternAtlas('war',base,geo),'qin-han':h};
  const list=Object.values(books);
  for(let y=1046;y>=-219;y--)assert(time.volumeFor(list,y));
  assert.equal(time.volumeFor(list,221,'war').volume,'war');
  assert.equal(time.volumeFor(list,221,'qin-han').volume,'qin-han');
  const {topics}=journeyAtlas(books,geo,json('landscape'));
  assert.equal(topics.length,23);
  assert.equal(topics.flatMap(t=>t.steps).length,185);
  assert.equal(topics.find(t=>t.id==='unification').steps.at(-1).volume,'war');
  assert.equal(topics.find(t=>t.id==='H02').steps.at(-1).year,date('公元91'));
});
test('校验拒绝无效史源、失效地名及时间倒置的归属表',()=>{
  const bad=structuredClone(h);
  bad.events[0].sourceIds=['missing'];
  assert.throws(()=>validateVolume(bad));
  const old=structuredClone(h);
  old.register.find(s=>s.name==='常安').start=-12;
  assert.throws(()=>validateVolume(old));
  const reverse=structuredClone(h);
  reverse.areas[0].owners.reverse();
  assert.throws(()=>validateVolume(reverse));
});
