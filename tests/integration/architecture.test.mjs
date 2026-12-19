import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=f=>readFileSync(f,'utf8');
const dist=f=>read('dist/'+f);
test('兼容十二卷、首页、城濮与专题入口，离线脚本路径全部可解析',()=>{
 const volumes=runInNewContext(dist('map-data.js')+';volumes');
 assert.equal(volumes.length,12);
 for(const page of ['index','journeys','chengpu',...volumes.map(v=>v.volume)]){
   const html=dist(page+'.html');
   assert(html.includes('id="map"')&&html.includes('id="reader"'));
   for(const [,path] of html.matchAll(/<script src="([^"]+)"/g)){
     assert(!path.includes(':')&&!path.startsWith('/'));
     assert(dist(path).length);
   }
 }
 const packs=readdirSync('dist/packs');
 assert.equal(packs.filter(n=>n.startsWith('topic-')).length,69);
 assert.equal(packs.filter(n=>n.startsWith('period-')).length,12);
});
test('历史计算与数据访问不能反向引用界面，领域层不执行 I/O',()=>{
 const files=readdirSync('src',{recursive:true}).map(f=>f.replaceAll('\\','/'));
 for(const path of files.filter(f=>/^(domain|repository|state)\/.*\.js$|^west-period.js$/.test(f))){
   const code=read('src/'+path).replace(/^\s*\/\/.*$/gm,'');
   assert.doesNotMatch(code,/from ['"][^'"]*(?:reader|map|app|timeline|topics|search)\//,path);
   if(!path.startsWith('repository/'))assert.doesNotMatch(code,/\b(document|window|fetch|loadPack|localStorage|history|location)\b|\$\('/,path);
 }
});
test('旧分享记录中的事件编号、地名和关联目标可用',()=>{
 const ids=new Set();
 const volumes=runInNewContext(dist('map-data.js')+';volumes');
 let records=0,domains=0;
 for(const v of volumes){
   const book=runInNewContext(dist(v.volume+'.territory.js')+dist(v.volume+'.data.js')+';atlas');
   const unique=new Set();
   for(const e of book.events){
     assert(e.key&&e.eventId&&e.place);
     assert(!unique.has(e.key));unique.add(e.key);ids.add(e.eventId);records++;
   }
   domains+=book.domains?.entries.length||0;
 }
 assert.deepEqual([records,ids.size,domains],[495,458,101]);
});
