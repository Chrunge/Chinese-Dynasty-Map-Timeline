import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import time from '../../src/domain/period.js';
import {packPath,unpackPath} from '../../tools/build/paths.mjs';
const script=k=>readFileSync('dist/'+k+'.js','utf8');
const directory=runInNewContext(script('map-data')+';volumes');
const book=k=>runInNewContext(script(k+'.territory')+script(k+'.data')+';atlas');

test('分卷脚本任意到达不覆盖当前地图，索引逐条对应史事',()=>{
  const context={};
  const ids=new Set();
  for(const v of directory){
    const k=v.volume;
    runInNewContext(script(k+'.territory')+script(k+'.data'),context);
    assert.equal(context.atlas.volume,'west');
    const data=context.books.get(k);
    assert(!data.domains&&!data.areas&&!data.zones);
    assert(context.territories.get(k).zones);
    assert.equal(data.events.length,v.events.length);
    for(const [i,[year,key,id]] of v.events.entries()){
      assert.equal(data.events[i].key,key);
      assert.equal(data.events[i].year,year);
      assert(Number.isInteger(id));ids.add(id);
    }
  }
  assert.equal(ids.size,458);
});
test('2958 个年份连续可达，输入、分享、返回同一纪年，交叠时保留首选卷',()=>{
  const {start}=directory[0],{last}=directory.at(-1);
  assert.equal(start-last+1,2958);
  for(let y=start;y>=last;y--){
    assert(time.volumeFor(directory,y));
    assert.equal(time.parseYear(time.yearParam(y),'BCE'),y);
    assert.equal(time.parseYear(time.westYear(y)),y);
  }
  for(const v of directory){
    const atlas=book(v.volume);
    for(let year=v.start;year>=v.last;year--){
      assert.equal(time.volumeFor(directory,year,v.volume).volume,v.volume);
      const state=time.westPeriod(atlas,year);
      assert(state.kings.length&&state.active.size,v.title+' '+year);
      if(!atlas.west)assert(state.phase);
      for(const row of atlas.domains?.entries||[]){
        if(row.state&&row.start>=year&&year>=row.end)assert(state.active.has(row.state),row.name);
      }
    }
  }
});
test('北界保持开放，荆州争夺地不着单方政权色，分界共享相同边段',()=>{
  const {entries,regions}=book('three-kingdoms').domains;
  for(const y of [189,200,208,214,219,229,238,263,265,280])assert(entries.some(r=>r.start===1-y));
  assert(entries.filter(r=>r.kind==='contested').every(r=>!r.state&&r.areas.length));
  assert(entries.some(r=>r.start===-279&&r.kind==='line'));
  const edges=key=>regions[key].map((a,i,ps)=>[a,ps[(i+1)%ps.length]].sort().join('|'));
  const sets=['wei238','shu238','wu238'].map(edges);
  for(const list of sets)for(const other of sets)if(list!==other)assert(list.filter(a=>other.includes(a)).length>=8);
  const tang=book('sui-tang').domains;
  assert(tang.entries.some(r=>r.kind==='indirect'&&!r.areas.length));
});
test('底图路径无损回读，首页不预载其他卷',()=>{
  const path='M-12407,221l0,1 11,14 -6,4 -1,-1ZM127,302l-15,-16 16,15 32,0';
  assert.equal(unpackPath(packPath(path)),path);
  assert(statSync('dist/map-data.js').size<710000);
  const index=readFileSync('dist/index.html','utf8');
  assert.deepEqual([...index.matchAll(/<script src="(.*?)"/g)].map(m=>m[1]),['map-data.js','west.territory.js','west.data.js']);
});
