import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
import {parseStamp,interval,orderEvents} from '../../tools/build/chronology.mjs';
import {connectEvents,identities,placeDirectory} from '../../tools/build/library.mjs';
import {compilePaths} from '../../tools/build/journeys.mjs';
import time from '../../src/domain/period.js';

const stamp=(from,to)=>interval({from,to,calendar:'gregorian'},parseStamp(from).axis);
test('公历不设零年，保留年月精度，校验闰日和跨年区间',()=>{
  assert.equal(parseStamp('前1').axis,1);
  assert.equal(parseStamp('1').axis,0);
  assert.equal(parseStamp('2000-02-29').label,'2000年2月29日');
  for(const d of ['0','前0','1900-02-29','1911-13','1911-11-31','1911-00','1911-01-00'])assert.throws(()=>parseStamp(d));
  assert.equal(stamp('前1','1-02').label,'前1年至1年2月');
  assert.equal(stamp('1911-10-10','1911-10').label,'1911年10月10日至1911年10月');
  assert.throws(()=>stamp('1912-01','1911-12'));
  assert.throws(()=>interval({from:'1912',calendar:'gregorian'},-1910));
  assert.throws(()=>interval({from:'1912',calendar:'lunar'},-1911));
});

test('同年排序保留只知年份的条目位置',()=>{
  const events=['1912-02-12',null,'1912-01-01'].map(d=>({year:-1911,date:d&&stamp(d)}));
  orderEvents(events);
  assert.deepEqual(events.map(e=>e.date?.from),['1912-01-01',undefined,'1912-02-12']);
});

test('同名事件须明确归组，跨卷年份、分卷和地址必须唯一对应',()=>{
  const periods=(y=4)=>['a','b'].map((volume,i)=>({volume,events:[{key:'e',year:i?y:4,title:'同名'}]}));
  const group={id:'a/e',refs:['a/e','b/e']};
  const join=(p,groups,details={})=>connectEvents(p,{}, {groups,details});
  assert.equal(join(periods(),[]).size,2);
  assert.equal(join(periods(),[group]).size,1);
  assert.throws(()=>join(periods(3),[group]),/年份/);
  assert.throws(()=>join(periods(),[group,group]));
  assert.throws(()=>join(periods(),[],{'a/e':{people:['missing']}}));
  assert.throws(()=>join(periods(),[],{'z/e':{}}));
  const p=periods();p[0].events.push({...p[0].events[0]});
  assert.throws(()=>join(p,[]));
});

test('人物履历必须有可追溯的书目和人物，地名不可重复归组',()=>{
  const sample=(person,sources)=>identities({
    people:{a:{name:'甲',aliases:[],records:[]}},activities:[{id:'1',person,sources}],
    sources:{s:{url:'https://example.org'}}
  },{people:{},aliases:{}});
  assert.equal(sample('a',['s']).people.a.activities.length,1);
  assert.throws(()=>sample('b',['s']));
  assert.throws(()=>sample('a',['x']));
  assert.throws(()=>sample('a',[]));
  const group={id:'a',label:'甲',sites:['a']};
  assert.throws(()=>placeDirectory({}, {a:{}}, [group,{...group,id:'b'}]));
  assert.throws(()=>placeDirectory({}, {}, [group]));
});

test('行程和关联分开校验，拒绝倒序、重复和无出处的路径',()=>{
  const p={from:1,to:2,track:0,type:'association',certainty:'context',sources:['s']};
  const paths=(...paths)=>compilePaths({id:'T',steps:[{site:'a'},{site:'b'}],tracks:['甲'],paths,sources:['s']});
  assert.deepEqual(paths(p),[[1,2,0]]);
  assert.throws(()=>paths(p,p));
  for(const bad of [{from:2,to:1},{track:1},{sources:[]},{sources:['x']},{type:'military'},{certainty:'documented'}]){
    assert.throws(()=>paths({...p,...bad}));
  }
});

const read=file=>readFileSync('dist/'+file+'.js','utf8');
const atlas=k=>runInNewContext((k==='journeys'?'':read(k+'.territory'))+read(k+'.data')+'\natlas');
const files=new Set();
const pack=k=>runInNewContext(read('packs/'+k),{registerPack:(id,data)=>{
  assert.equal(k,id);files.add(k+'.js');return data;
}});
test('离线专题目录、全部资料包、人物、站点、史事与分卷链接互相对应',()=>{
  const j=atlas('journeys'),db=pack('library'),text=pack('text');
  const books=Object.fromEntries(Object.keys(j.periods).map(k=>[k,atlas(k)]));
  assert.equal(Object.keys(books).length,12);
  assert.equal(j.topics.length,69);
  assert.equal(db.names.length,721);
  const places=runInNewContext(read('map-data')+'\nplaceIndex');
  for(const r of places){
    const v=books[r.volume],url=new URL(r.href,'https://example.org');
    const params=new URLSearchParams(url.hash.slice(1)),id=params.get('place');
    assert.equal(url.pathname,'/'+r.volume+'.html');
    if(r.volume==='journeys'){
      const t=j.topics.find(t=>t.id===params.get('route'));
      const s=t.steps[Number(params.get('step'))-1];
      assert.equal(r.id,'topic/'+s.site);
      assert.equal(r.start,s.year);
      assert.equal(j.sites[s.site].modern,r.modern);
      continue;
    }
    assert.equal(params.get('year'),time.yearParam(r.start));
    assert(v.start>=r.start&&r.start>=r.end&&r.end>=v.last,r.href);
    if(v.register)assert(v.register.some(p=>p.id===id&&p.name===r.name&&p.start>=r.start&&p.end<=r.end),r.href);
    else for(const y of [r.start,r.end])assert.equal(time.westPeriod(v,y).active.get(id)?.city,r.name,r.href);
  }
  const names=new Set(db.names.map(n=>n.id));
  assert.equal(names.size,db.names.length);
  const topics=new Map();
  for(const k in books){
    assert.deepEqual(Object.keys(j.periods[k]),['title']);
    assert.equal(pack('period-'+k).start,books[k].start);
  }
  for(const t of j.topics){
    const full=pack('topic-'+t.id);
    topics.set(t.id,full);
    assert.equal(full.id,t.id);
    assert.equal(t.steps.length,full.steps.length);
    assert(!t.paths&&!t.links);
    for(const [i,s] of full.steps.entries()){
      assert(!('story' in t.steps[i]));
      assert.equal(text[t.id][i],s.story);
      assert.equal(t.steps[i].site,s.site);
      const v=books[s.volume];
      assert(j.sites[s.site]&&j.sources[s.source]&&s.evidence.time&&s.evidence.place&&s.evidence.presence);
      assert(s.year<=v.start&&s.year>=v.last);
      for(const id of s.people||[])assert(names.has(id));
      if(s.event){
        const e=v.events.find(e=>e.key===s.event);
        assert.equal(e.year,s.year);assert.equal(e.eventId,s.eventId);
        assert(v.routeLinks[e.key].some(link=>link.id===t.id));
      }
    }
    compilePaths(full);
  }
  assert.equal([...topics.values()].reduce((n,t)=>n+t.steps.length,0),496);
  assert(topics.get('Q08').paths.every(p=>p.type==='association'));
  assert.equal(topics.get('Q08').steps[0].date,'1911年10月10日');
  assert.equal(Object.keys(db.events).length,458);
  assert.equal(db.events['qin-han/liu-qh-067-ce208'].entries.length,2);
  for(const e of Object.values(db.events)){
    for(const r of e.entries){
      const v=books[r.volume],entry=v.events.find(x=>x.key===r.key);
      assert.equal(entry.eventId,e.id);
      assert.equal(r.url,r.volume+'.html#year='+time.yearParam(entry.year)+'&event='+entry.key);
      assert.equal(entry.parallels.length,e.entries.length-1);
      for(const link of v.routeLinks[r.key]){
        const step=Number(link.url.split('&step=')[1]);
        assert.equal(topics.get(link.id).steps[step-1].eventId,e.id);
      }
    }
  }
  let activities=0,stages=0;
  const profiles=new Map();
  for(const n of db.names){
    if(!profiles.has(n.book))profiles.set(n.book,pack('people-'+n.book));
    const bundle=profiles.get(n.book),p=bundle.people[n.id];
    assert.equal(p.name,n.name);
    for(const t of p.topics)assert(topics.get(t.id).steps[t.step-1]);
    for(const id of p.events)assert(db.events[id]);
    for(const r of [...p.records,...p.activities,...p.stages]){
      if(r.eventId)assert(db.events[r.eventId]);
      assert(r.sources.length&&r.sources.every(k=>bundle.sources[k].url));
    }
    activities+=p.activities.length;stages+=p.stages.length;
  }
  assert.equal(activities,259);assert.equal(stages,263);
  const qin=profiles.get('qin-han').people['qh-person-ying-zheng'].activities[0];
  assert.equal(qin.reference.year,247);
  assert.equal(qin.year,null);
  assert.equal(profiles.get('atlas').people['person-099'].activities[0].reference.year,551);
  assert.deepEqual([...files].sort(),readdirSync('dist/packs').sort());
});

test('三组选读覆盖人物、战役与迁徙，对读可返回，路线尊重行动主体',()=>{
  const j=atlas('journeys');
  for(const [name,count] of [['人物生平',6],['军事行动',5],['历史变迁',5]]){
    const topics=j.topics.filter(t=>t.tag===name);
    assert.equal(topics.length,count);
    for(const short of topics){
      const full=pack('topic-'+short.id);
      for(const id of full.related||[])assert(pack('topic-'+id).related.includes(full.id));
      for(const s of full.steps){
        assert(s.source&&s.heading&&s.story&&s.evidence.time&&s.evidence.place);
        if(s.approx)assert(s.evidence.time.includes('约'));
      }
    }
  }
  for(const id of ['Q09','Q10','WJ04'])assert(pack('topic-'+id).paths.every(p=>p.type==='association'));
  const m=pack('topic-Y05');
  assert.equal(new Set(m.paths.map(p=>p.track)).size,3);
  assert(m.basemap.land&&m.basemap.lakes&&m.basemap.rivers);
  assert(m.steps.some(s=>j.sites[s.site].xy[0]<25));
  assert.equal(pack('topic-TK04').steps[3].actor,'马谡');
  assert.equal(pack('topic-M04').steps.slice(0,3).map(s=>s.site).join(),'im029,im030,im017');
  assert.equal(pack('topic-ST06').steps[10].year,-644);
});

test('构建出的页面脚本可以解析，专题路径拒绝无名或越界的途经点',()=>{
  for(const page of readdirSync('dist').filter(n=>n.endsWith('.html'))){
    const html=readFileSync('dist/'+page,'utf8');
    const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert(scripts.length,page);
    for(const [,src] of scripts)new Script(src,{filename:page});
  }
  const route=pack('topic-ST06');
  const path=route.paths.find(p=>p.from===9);
  assert(path.via.some(([name])=>name==='疏勒'));
  path.via=[['',75,39]];
  assert.throws(()=>compilePaths(route),/途经地/);
  path.via=[['越界',190,39]];
  assert.throws(()=>compilePaths(route),/途经地/);
});
