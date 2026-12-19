import test from 'node:test';
import assert from 'node:assert/strict';
import state from '../../src/state/store.js';
const book={timeline:true,events:[]};
test('年份、事件和地点一次提交，取消订阅后停止通知',()=>{
 const store=state.createReadingStore(book,{});
 const chapter={key:'e1'},period={year:1,events:[chapter]};
 const seen=[];
 const off=store.on('year',s=>seen.push([s.period.year,s.chapter?.key,s.place]));
 store.commit('year',{period,chapter,place:null});
 off();
 assert.throws(()=>store.commit('year',{period,chapter:{key:'wrong'}}),/不一致/);
 assert.equal(store.current.chapter,chapter);
 store.commit('year',{period,chapter:null,place:null});
 assert.deepEqual(seen,[[1,'e1',null]]);
});
test('换卷清除旧选择，保留图层偏好，各页面状态互不干扰',()=>{
 const a=state.createReadingStore(book,{}),b=state.createReadingStore(book,{});
 a.current.layers.land=false;a.current.hiddenPolities.add('one');
 a.switchBook({...book,volume:'next'},{});
 assert(!a.current.hiddenPolities.size&&b.current.layers.land&&!a.current.layers.land);
 assert.throws(()=>a.commit('step',{route:{steps:[{year:1}]},index:0,period:{year:0}}),/不一致/);
 assert.throws(()=>a.commit('year',{invalid:1}),/未知/);
});
