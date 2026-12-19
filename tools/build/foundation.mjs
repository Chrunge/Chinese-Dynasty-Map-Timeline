import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=process.env.DYNASTY_HISTORY_ROOT||fileURLToPath(new URL('../../../02-中国朝代时间线/',import.meta.url));
const digest=s=>createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex');

export function openFoundation(dir){
  const read=file=>readFileSync(resolve(dir,file),'utf8');
  if(!existsSync(resolve(dir,'dist/history-core.json')))throw Error('缺少共享资料。请先在中国朝代时间线执行 node build.mjs，或设置 DYNASTY_HISTORY_ROOT 指向已构建的仓库。');
  const text=read('dist/history-core.json');
  const release=JSON.parse(read('dist/release.json'));
  assert.equal(digest(text),release.assets['history-core.json'],'共享资料包与发布清单不一致');
  const data=JSON.parse(text);
  assert(data.schema===1&&data.axis==='bce-axis','无法识别共享资料版本');
  for(const [file,hash] of Object.entries(data.inputs)){
    assert(/^data\/[\w\u3400-\u9fff/-]+\.json$/.test(file),'无效的共享文件路径');
    assert.equal(digest(read(file)),hash,file+' 已变动。请先重建中国朝代时间线');
  }
  return data;
}
export const core=openFoundation(root);
export const datasetFor=volume=>['west','spring','war','atlas'].includes(volume)?'zhou':volume;
export const polityKey=(volume,id)=>core.extensions.polities[datasetFor(volume)+'/'+id]||id;
export const sharedSite=e=>core.places[e.site];

function reference(book,id){
  const r=core.sources[id],title=r?.titles[book];
  assert(title,book+' 缺少史源 '+id);
  return {id,title,url:r.url};
}

function timeline(volume){
  const key=volume==='west'||volume==='east'?'zhou':volume;
  const book=core.books[key];
  assert(book,'未登记卷 '+volume);
  let {start,last,rulers,events}=book;
  let states;
  if(key==='zhou'){
    const west=volume==='west';
    const period=book.periods.find(p=>p.id===(west?'west':'all'));
    start=west?period.start:770;last=west?period.end-1:period.end;
    states=book.states.filter(s=>period.polityIds.includes(s.id));
    rulers=rulers.filter(r=>period.polityIds.includes(r.stateId)&&r.start>=last&&r.end<=start);
    events=events.filter(e=>e.year<=start&&e.year>=last);
  }else if(key==='qin-han'){
    start=221;
    rulers=rulers.filter(r=>r.end<=start);
    events=events.filter(e=>e.year<=start);
  }
  const ids=new Set([...events,...rulers].flatMap(r=>r.sourceIds));
  const sources=[...ids].map(id=>reference(key,id));
  return {start,last,end:volume==='west'?last+1:last,states,rulers,events,sources};
}

function profiles(){
  const people={},activities=[],sources={};
  const append=(book,row)=>{
    const label=book==='zhou'?'atlas':book;
    const {sourceIds,...rest}=row;
    const refs=sourceIds.map(id=>{
      const key=label+'/'+id;
      sources[key]??=reference(book,id);
      return key;
    });
    return {...rest,book:label,sources:refs};
  };
  for(const [id,p] of Object.entries(core.people)){
    const records=p.records.filter(r=>r.book!=='xia-shang').map(r=>append(r.book,r));
    if(records.length)people[id]={name:p.name,aliases:p.aliases,records};
  }
  for(const [book,view] of Object.entries(core.books)){
    if(book==='xia-shang')continue;
    for(const row of [...view.activities,...view.stages])activities.push(append(book,row));
  }
  return {people,activities,sources};
}

const {events,locations,modern,historical,medieval}=core.extensions;
const lookups={
  identities:{people:core.extensions.people,aliases:{}},events,locations,
  gazetteer:Object.values(core.places).filter(p=>p.id&&!p.key),
  'medieval-places':Object.fromEntries(Object.values(core.places).filter(p=>p.key).map(({key,...p})=>[key,p])),
  'medieval-modern':modern,'historical-sources':historical,'medieval-references':medieval
};
export function sharedView(id){
  if(id.endsWith('-timeline'))return structuredClone(timeline(id.slice(0,-9)));
  if(id==='people')return structuredClone(profiles());
  if(Object.hasOwn(lookups,id))return structuredClone(lookups[id]);
}
