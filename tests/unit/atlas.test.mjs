import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validate} from '../../tools/validate/validate.mjs';
const read=file=>fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const atlas=JSON.parse(read('data/topics/atlas.json'));
const {camera,project,scaleBar,curve}=vm.runInNewContext(read('src/map/geometry.js')+'\n;({camera,project,scaleBar,curve})');

test('四幕按时间排列，相关诸侯可回查，陶丘共用一个坐标',()=>{
  validate(atlas);
  assert.equal(atlas.places.length,18);
  assert.deepEqual(atlas.events[0].xy,atlas.places.find(p=>p.id==='cao').xy);
  const copy=structuredClone(atlas);
  copy.events[1].ids.push('taoqiu');
  assert.throws(()=>validate(copy));
});
test('投影与地形范围一致，线和色块可以生成',()=>{
  const [x,y]=project([101.25,43.06888777416962]);
  assert.ok(Math.abs(x)<1e-6&&Math.abs(y)<1e-6);
  for(const area of Object.values(atlas.zones))assert.ok(curve(area,true).endsWith(' Z'));
  for(const [,points] of atlas.rivers)assert.doesNotMatch(curve(points),/NaN|undefined/);
});
test('桌面及手机初始视野包含城濮，平移缩放不越界',()=>{
  for(const [w,h] of [[1066,745],[390,465],[320,270],[2200,1000]]){
    const c=camera();
    c.resize(w,h);
    const [x,y]=project(atlas.events[1].xy),f=c.frame;
    assert.ok(x*f.z+f.left>20&&x*f.z+f.left<w-20);
    assert.ok(y*f.z+f.top>20&&y*f.z+f.top<h-20);
    for(const dir of [1,-1]){
      c.move(.00001,0,0,dir*50000,dir*50000);
      const {left,top,z,min}=c.frame;
      assert.equal(z,min);
      assert.ok(left-12288*z<=1e-6&&top-7680*z<=1e-6&&left+14336*z>=w-1e-6&&top+12800*z>=h-1e-6);
    }
  }
});
test('双指缩放保持锚点，比例尺随纬度变化',()=>{
  const c=camera();c.resize(1040,740);
  const f=c.frame;
  c.move(1.5,380,271,405,300);
  const g=c.frame;
  assert.ok(Math.abs((380-f.left)/f.z-(405-g.left)/g.z)<1e-6);
  assert.ok(Math.abs((271-f.top)/f.z-(300-g.top)/g.z)<1e-6);
  const north=scaleBar(1000,.4,95),south=scaleBar(3000,.4,95);
  assert.ok(north.width/north.km>south.width/south.km);
});

test('全国视野容纳最西、最东、最北和南海，改变尺寸后保留视野',()=>{
  const c=camera();
  c.resize(1066,745);c.nationwide();
  for(const [w,h] of [[1066,745],[753,610],[1700,800],[580,660]]){
    c.resize(w,h);
    const {left,top,z,preset}=c.frame;
    assert.equal(preset,'national');
    for(const xy of [[73.50,39],[135.1,48],[122.3,53.57],[112.3,3.82]]){
      const [x,y]=project(xy);
      assert.ok(left+x*z>0&&left+x*z<w&&top+y*z>0&&top+y*z<h);
    }
  }
  c.home();assert.equal(c.frame.preset,'home');
});
test('区划、县市和海岸路径可供离线显示',()=>{
  const geo=JSON.parse(read('data/geography/geography.json'));
  assert.equal(new Set(geo.provinces.map(p=>p[0])).size,34);
  for(const key of ['country','maritime','frontier','divisions','lakes','coast']){
    assert.match(geo[key],/^M[0-9 ,MZ-]+$/);
  }
  for(const name of ['乌鲁木齐','台北','菏泽','鄄城县','曲阜市']){
    assert.ok(geo.cities.some(c=>c[0]===name));
  }
});

const landscape=JSON.parse(read('data/geography/landscape.json'));
const water=JSON.parse(read('data/geography/hydrology.json'));
test('河口、泽地和八个专题具备可回查的资料',()=>{
  validate(atlas,landscape,water);
  assert.equal(landscape.scenes.length,8);
  assert.equal(landscape.wetlands.length,10);
  assert.notEqual(water.oldCoast,JSON.parse(read('data/geography/geography.json')).coast);
  const copy=structuredClone(landscape);
  delete copy.sources.yu;
  assert.throws(()=>validate(atlas,copy,water));
});
test('古河道的流向与汇合点一致',()=>{
  const rivers=new Map(atlas.rivers.map(([name,coords])=>[name,coords]));
  const end=name=>rivers.get(name).at(-1);
  assert.ok(end('河水')[1]>38.5&&end('河水')[0]<118);
  assert.ok(end('淮水')[1]>33.5&&end('淮水')[0]>119);
  assert.ok(end('济水')[0]>118&&end('济水')[1]>37);
  for(const [a,b] of [['泗水','淮水'],['沂水','泗水'],['沭水','泗水'],['汉水','江水'],['漳水','河水'],['沁水','河水'],['颍水','淮水']]){
    assert.ok(rivers.get(b).some(([x,y])=>x===end(a)[0]&&y===end(a)[1]),a+' 入 '+b);
  }
});
test('迁都年代和晋的河内地块独立于都城位置',()=>{
  const towns=new Map(atlas.places.map(p=>[p.id,p]));
  assert.equal(towns.get('wei').city,'楚丘');
  assert.equal(towns.get('jin').city,'绛');
  assert.equal(towns.get('zhu').kind,'region');
  assert.ok(landscape.outliers.some(([id])=>id==='jin'));
  assert.ok(atlas.places.every(p=>p.basis&&p.how));
});
