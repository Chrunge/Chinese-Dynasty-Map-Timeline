import test from 'node:test';
import assert from 'node:assert/strict';
import {periodModel,waterProfile,homeFrame,fiefRelation} from '../../src/domain/cartography.js';
import {createSequence} from '../../src/domain/sequence.js';
import time from '../../src/domain/period.js';

test('时期模型区分疆域、活动区和无效政权，重定位国名时不改原资料',()=>{
  const origin={id:'a',label:[2,3]},bound=[[1,2],[3,4],[2,3]];
  const origins=new Map([['a',origin],['b',{id:'b'}]]);
  const record={...origin,lands:[{points:bound}],color:'green'};
  const area={state:'a',start:300,end:299,kind:'map',label:[4,5],areas:['r']};
  const book={timeline:true,domains:{entries:[area,{...area,state:'b'}],regions:{r:bound}}};
  for(const year of [301,300,299,298]){
    const model=periodModel(book,{year,active:new Map([['a',record]])},origins);
    const show=year===300||year===299;
    assert.equal(model.entries.length,show?1:0);
    assert.deepEqual(model.regions.get('a').label,show?[4,5]:[2,3]);
    assert.deepEqual(model.regions.get('a').polygons,[bound]);
    assert.equal(model.regions.get('b').visible,false);
  }
  assert.deepEqual(origin.label,[2,3]);
});
test('水系、视野与分封关系随卷和年份切换',()=>{
  assert(waterProfile('west').coasts);
  assert(!waterProfile('ming').coasts);
  assert.deepEqual(homeFrame({volume:'three-kingdoms'}),[110.5,31.1,7200,6300]);
  const west={fiefs:{qin:['附庸']}};
  assert.equal(fiefRelation(west,771,'qin')[0],'附庸');
  assert.equal(fiefRelation(west,770,'qin')[0],'异姓');
});
test('跨卷按史事前进时跳过重刊，按年播放从前1年到公元1年',()=>{
  const a={volume:'a',start:2,last:1,events:[[2,'one',1],[1,'two',2]]};
  const b={volume:'b',start:1,last:0,events:[[1,'other',2],[0,'three',3]]};
  const sequence=createSequence([a,b],time.volumeFor);
  assert.equal(sequence.chronology.length,3);
  const at={book:a,chapter:{key:'two'},period:{year:1}};
  assert.equal(sequence.target(at,1).key,'three');
  assert.deepEqual(sequence.target(at,1,true),{year:0});
  assert.equal(sequence.target({book:b,chapter:{key:'three'},period:{year:0}},-1).key,'other');
});
