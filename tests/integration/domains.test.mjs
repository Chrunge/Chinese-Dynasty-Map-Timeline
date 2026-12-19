import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {attachDomains} from '../../tools/build/domains.mjs';
import {json} from '../../tools/build/volume.mjs';
import time from '../../src/domain/period.js';

const volume=k=>runInNewContext(readFileSync('dist/'+k+'.territory.js','utf8')+readFileSync('dist/'+k+'.data.js','utf8')+'\natlas');
function entries(book,date){
  const y=date<0?-date:1-date;
  return volume(book).domains.entries.filter(r=>r.start>=y&&r.end<=y);
}
test('疆域分期只进入本卷，所有年份、政权、图形和出处都可以解析',()=>{
  for(const {volume:id} of json('volumes')){
    const book=volume(id);
    if(id==='west'){assert(!book.domains);continue}
    const {entries,references,regions}=book.domains;
    assert(entries.length);
    for(const r of entries){
      assert(r.sources.every(k=>references[k]?.[1].startsWith('https://')));
      assert(r.areas.every(k=>regions[k]?.length>=3));
      for(const year of [r.start,r.end])if(r.state)assert(time.westPeriod(book,year).active.has(r.state));
    }
  }
});
test('西域都护、唐两都护、台湾府与建省分期及割让后的显示',()=>{
  const has=(k,date,name)=>entries(k,date).some(r=>r.name===name);
  assert(!has('qin-han',-61,'西域都护府'));
  assert(has('qin-han',-60,'西域都护府'));
  for(const name of ['安西大都护府','北庭大都护府','安南都护府','河西节度使','剑南节度使','平卢节度使']){
    assert(has('sui-tang',742,name),name);
  }
  assert(!has('qing',1683,'台湾府'));
  assert(has('qing',1684,'台湾府'));
  assert(!has('qing',1885,'台湾府'));
  assert(has('qing',1885,'台湾建省'));
  assert(!has('qing',1895,'台湾建省')&&!has('qing',1895,'澎湖'));
});
test('年图不跨年套用，交往关系不生成管辖范围',()=>{
  assert.equal(entries('war',-295).filter(r=>r.kind==='map').length,9);
  assert(!entries('war',-290).some(r=>r.kind==='map'));
  for(const year of [237,238,239]){
    const maps=entries('three-kingdoms',year).filter(r=>r.kind==='map');
    assert.equal(maps.length,year===238?3:0);
  }
  const tribute=entries('liao-jin-song',1070).find(r=>r.kind==='contact');
  assert(tribute&&!tribute.state&&!tribute.areas.length);
  const v=volume('liao-jin-song');
  delete v.domains;
  const data=json('domains');
  data.entries=[data.entries.find(r=>r.kind==='contact')];
  data.entries[0].areas=['turfan'];
  assert.throws(()=>attachDomains({'liao-jin-song':v},data),/交往/);
});
