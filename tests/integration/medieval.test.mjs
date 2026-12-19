import test from 'node:test';
import assert from 'node:assert/strict';
import {json,validateVolume} from '../../tools/build/volume.mjs';
import {medievalAtlas,addModern} from '../../tools/build/medieval.mjs';
import {journeyAtlas} from '../../tools/build/journeys.mjs';
import {chronologyAtlas} from '../../tools/build/han-data.mjs';
import {easternAtlas} from '../../tools/build/east-data.mjs';
import {westernAtlas} from '../../tools/build/west-data.mjs';
import time from '../../src/domain/period.js';

const base=json('atlas'),geo=addModern(json('geography'));
const books=json('volumes').filter(v=>v.adapter==='medieval').map(({volume})=>medievalAtlas(volume,base,geo));
const [three,jin,tang,five,song,yuan,ming,qing]=books;
const at=(v,y)=>time.westPeriod(v,1-y);
const owner=(v,y,name)=>[...at(v,y).active.values()].find(s=>s.lands.some(a=>a.name===name))?.id;
const city=(v,y,id)=>at(v,y).active.get(id)?.city;

test('三国至清八卷逐年校验，史事和地点都有出处',()=>{
  assert.equal(books.length,8);
  assert.deepEqual(books.map(b=>b.events.length),[29,37,32,26,47,36,44,72]);
  assert.equal(books.flatMap(b=>b.events.filter(e=>e.original)).length,105);
  for(const v of books){
    validateVolume(v);
    for(const e of v.events){
      const p=v.register.find(s=>s.id===e.site);
      assert(p&&p.start>=e.year&&p.end<=e.year,e.key);
      assert(v.sources.some(r=>e.sourceIds.includes(r.id)&&r.url?.startsWith('https://')),e.key);
    }
  }
});
test('八卷交界共享同一地名、都城和地区归属',()=>{
  function fingerprint(v,y){
    return [...at(v,y).active].map(([id,p])=>[id,p.city,p.name,p.lands.map(a=>a.name)]);
  }
  for(const [i,v] of books.entries()){
    if(!i)continue;
    const before=books[i-1];
    for(let y=1-v.start;y<=1-before.last;y++)assert.deepEqual(fingerprint(v,y),fingerprint(before,y),String(y));
  }
});
test('曹魏、蜀汉和孙吴交替，西晋以后的十六国及南北朝',()=>{
  assert.equal(city(three,222,'sun-wu'),'武昌');
  assert.equal(city(three,229,'sun-wu'),'建业');
  assert.equal(owner(three,262,'蜀郡'),'shu-han');
  assert.equal(owner(three,263,'蜀郡'),'cao-wei');
  assert.equal(owner(three,280,'吴会'),'western-jin');
  assert.equal(city(jin,398,'northern-wei'),'平城');
  assert.equal(city(jin,494,'northern-wei'),'洛阳');
  assert.equal(city(jin,535,'eastern-wei'),'邺');
  assert.equal(city(jin,535,'western-wei'),'长安');
  assert.equal(owner(jin,589,'吴会'),'sui');
});
test('武周复唐、燕云、宋初削平诸国',()=>{
  assert.equal(owner(tang,690,'关中'),'wu-zhou');
  assert(!at(tang,690).active.has('tang'));
  assert.equal(owner(tang,705,'关中'),'tang');
  assert.equal(owner(five,937,'幽燕'),'later-jin');
  assert.equal(owner(five,938,'幽燕'),'liao');
  assert.equal(owner(five,977,'吴会'),'wuyue');
  assert.equal(owner(five,978,'吴会'),'northern-song');
  assert.equal(owner(five,979,'太原'),'northern-song');
});
test('开封与应天，金的迁都，临安失守后行朝延至1279年',()=>{
  assert.equal(owner(song,979,'代北'),'liao');
  assert.equal(city(song,995,'western-xia'),'夏州故城');
  assert.equal(owner(song,1142,'襄樊'),'southern-song');
  assert.equal(owner(song,1272,'襄樊'),'southern-song');
  assert.equal(owner(song,1273,'襄樊'),'mongol-yuan');
  assert.equal(city(song,1126,'northern-song'),'开封');
  assert.equal(city(song,1127,'southern-song'),'应天');
  assert.equal(city(song,1153,'jin-jurchen'),'中都');
  assert.equal(city(song,1214,'jin-jurchen'),'开封');
  assert.equal(at(song,1271).active.get('mongol-yuan').name,'元');
  assert.equal(city(song,1276,'southern-song'),'福州');
  assert.equal(city(song,1278,'southern-song'),'碙洲');
  assert.equal(at(song,1279).events.at(-1).place,'崖山');
  assert(!at(song,1279).active.has('southern-song'));
  assert.throws(()=>at(song,1280));
});
test('十二卷纪年从前1046年到1912年，专题与当年史事双向对应',()=>{
  const list=[westernAtlas(base,geo),easternAtlas('spring',base,geo),easternAtlas('war',base,geo),chronologyAtlas('qin-han',base,geo),...books];
  for(let y=1046;y>=-1911;y--)assert(time.volumeFor(list,y));
  const volumes=Object.fromEntries(list.map(b=>[b.volume,b]));
  const {topics}=journeyAtlas(volumes,geo,json('landscape'));
  assert.equal(topics.length,69);
  assert.equal(topics.flatMap(t=>t.steps).length,496);
  assert.deepEqual(topics.find(t=>t.id==='SL04').steps.map(s=>1-s.year),[1276,1276,1278,1279]);
  assert.deepEqual(topics.find(t=>t.id==='Q08').steps.map(s=>1-s.year),[1911,1911,1911,1912,1912]);
  for(const t of topics.slice(21))for(const s of t.steps){
    if(!s.event){
      assert(s.heading&&s.story&&s.source&&s.evidence.place&&s.evidence.time);
      continue;
    }
    assert(volumes[s.volume].events.some(e=>e.key===s.event&&e.year===s.year&&e.site===s.site));
  }
});

test('元两都与明两京，明末诸政权和郑氏的不同终点',()=>{
  assert.equal(city(yuan,1260,'mongol-yuan'),'上都');
  assert.equal(city(yuan,1271,'mongol-yuan'),'燕京');
  assert.equal(city(yuan,1272,'mongol-yuan'),'大都');
  assert.equal(owner(yuan,1368,'幽燕'),'ming');
  assert.equal(city(ming,1368,'northern-yuan'),'上都');
  assert.equal(city(ming,1420,'ming'),'应天府');
  assert.equal(city(ming,1421,'ming'),'北京');
  assert.equal(city(ming,1644,'southern-ming'),'应天府');
  assert.equal(city(ming,1645,'southern-ming'),'福州');
  assert(!at(ming,1662).active.has('southern-ming'));
  assert.equal(owner(ming,1662,'台湾西南'),'zheng-taiwan');
  assert.equal(owner(ming,1683,'台湾西南'),'later-jin-qing');
});
test('清代驻地、天京、武昌、清帝退位和地图终点',()=>{
  const id='later-jin-qing';
  assert.equal(city(qing,1616,id),'赫图阿拉');
  assert.equal(city(qing,1625,id),'沈阳');
  assert.equal(at(qing,1636).active.get(id).name,'清');
  assert.equal(city(qing,1644,id),'北京');
  assert.equal(owner(qing,1853,'江宁'),'taiping');
  assert.equal(owner(qing,1864,'江宁'),id);
  assert.equal(owner(qing,1895,'台湾西南'),undefined);
  assert.equal(at(qing,1911).events.find(e=>e.title==='武昌起义').modern,'武汉');
  assert.equal(owner(qing,1911,'江宁'),undefined);
  assert.equal(owner(qing,1911,'蜀郡'),undefined);
  assert.equal(owner(qing,1911,'幽燕'),id);
  const final=at(qing,1912);
  assert.deepEqual(final.events.map(e=>e.title),['中华民国临时政府成立','清帝退位']);
  assert.match(final.events[1].paragraphs[0],/1912年2月12日/);
  assert(!final.active.has(id));
  assert(final.kings.some(k=>k.name.includes('溥仪')));
  assert(final.active.has('republic'));
  assert.throws(()=>at(qing,1913));
});
