import assert from 'node:assert/strict';
export function validate(d,landscape,water){
 const names=new Set();
 const point=xy=>assert(Array.isArray(xy)&&xy.length===2&&xy.every(Number.isFinite)&&xy[0]>101.25&&xy[0]<126.5625&&xy[1]>24.53&&xy[1]<43.06,'地形范围外的坐标 '+xy);
 assert.equal(d.year,632);
 for(const p of d.places){
  assert(p.id&&!names.has(p.id)&&p.name&&p.now&&p.basis&&p.how&&p.info&&/^#[0-9a-f]{6}$/.test(p.color));
  point(p.xy);point(p.label);names.add(p.id);
 }
 for(const [id,poly] of Object.entries(d.zones)){
  assert(names.has(id)&&poly.length>=3);
  poly.forEach(point);
 }
 const ids=new Set(names);
 for(const e of d.events){
  assert(e.key&&!names.has(e.key)&&e.quote&&e.place&&e.ids.every(id=>ids.has(id)));
  names.add(e.key);point(e.xy);
 }
 for(const [name,river]of d.rivers){assert(name&&river.length>1);river.forEach(point)}
 for(const arr of Object.values(d.geo))for(const [,x,y] of arr)point([x,y]);
 if(landscape){
  const scenes=new Set();
  for(const [id,title,xy,zoom,q,a,b,refs] of landscape.scenes){
   assert(!scenes.has(id)&&title&&q&&a&&b&&zoom>0&&refs.every(r=>landscape.sources[r]));
   scenes.add(id);
   assert(xy.length===2&&xy.every(Number.isFinite));
  }
  for(const [name,x,y,polygon,type] of landscape.wetlands){
   assert(name&&['lake','marsh'].includes(type)&&polygon.length>3);
   point([x,y]);polygon.forEach(point);
  }
  for(const [id,polygon] of landscape.outliers){assert(ids.has(id));polygon.forEach(point)}
  for(const key of ['oldEdge','nowEdge','oldCoast','changed','uplands','mainRivers','tributaries']){
   assert.match(water[key],/^M[0-9 ,MZ-]+$/);
  }
 }
 assert.deepEqual(d.events.map(e=>e.key),['taoqiu','chengpu','jiantu','wen']);
}
