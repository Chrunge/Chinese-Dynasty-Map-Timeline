import {sharedSite} from './foundation.mjs';
import assert from 'node:assert/strict';
import {json} from './files.mjs';
const snapshot=json('east-timeline');
const sites=json('east-events');
const {capitals,areas}=json('east-lands');
const chapters=json('chapters');
// Additional states provide context for the annexations in the Warring States period.
const extras=[
 {id:'ba',name:'巴',start:475,end:316,color:'#a3755e'},
 {id:'shu',name:'蜀',start:475,end:316,color:'#798a51'},
 {id:'zhongshan',name:'中山',start:414,end:296,color:'#ac7353',interruptions:[{start:406,end:381}]}
];
const geographyNotes={
 e25:['晋文公率军救宋，晋、楚在城濮相遇。晋军取胜，楚军退走。','这一年，晋文公又在践土、温与诸侯相会，晋国从汾水流域走到了中原会盟的中心。'],
 e34:['晋厉公死后，晋国卿大夫迎立在周王室的公孙周，他就是晋悼公。','悼公整顿政务，重新主持诸侯会盟。'],
 e79:['巴、蜀相争，秦军自关中南下，先取蜀，随后兼并巴。','秦由此获得成都平原的粮食与人口，又能沿江向东，直通楚国西部。'],
 e104:['齐王建投降，秦王政在咸阳议定新称号，称始皇帝。','此时六国都已灭亡，卫君仍寄居野王。图上保留卫君的居地，直到前209年，秦二世才废去他的君号。'],
 e103:['秦王政二十五年，秦军在辽东俘获燕王喜，又在代地俘获代王嘉。','蓟和邯郸早已失守。直到此时，燕、赵两国的余部才相继结束。']
};
const colors={liang:'#aa633c',han:'#af8241',zhao:'#8e536d',qin:'#b25435',jin:'#8b6347',zhou:'#a88c3a',yan:'#776ba1'};
function seat(c){
 const {state,city,xy,modern,info,basis,start}=c;
 const region=['丹阳','太湖','会稽','汧渭','翼','顾','襄平','代','郑地'].includes(city)||city==='郢';
 return {state,city,xy,modern,now:modern+'一带',info,basis,start,kind:region?'region':'city',
  label:[xy[0]-.53,xy[1]+.49]};
}
export function easternAtlas(volume,base,geo){
 const spring=volume==='spring',start=spring?770:475,last=spring?476:221;
 const title=spring?'春秋':'战国';
 const inside=y=>y<=start&&y>=last;
 const city=name=>assert(geo.cities.some(c=>c[0]===name),name);
 const states=[...snapshot.states,...extras].map(s=>({...s,fall:s.id==='jin'?376:s.id==='qin'?0:s.end}))
  .filter(s=>s.start>=last&&s.fall<=start);
 const places=[],variants=[];
 for(const s of states){
   const records=capitals.filter(c=>c.state===s.id);
   for(const [i,c] of records.entries()){
     city(c.modern);
     if(i)assert(c.start<records[i-1].start);
     const until=records[i+1]?records[i+1].start+1:221;
     if(until>start||c.start<last)continue;
     const v={...seat(c),end:until,start:Math.min(start,c.start)};
     if(!places.some(p=>p.id===s.id)){
       const color=s.color||colors[s.id]||base.places.find(p=>p.id===s.id)?.color;
       assert(color,s.id);
       places.push({...v,id:s.id,name:s.id==='zhou'?'周':s.name,color});
     }
     variants.push(v);
   }
   assert(places.some(p=>p.id===s.id),s.id);
 }
 const rulers=snapshot.rulers.filter(r=>r.start>=last&&r.end<=start);
 const royals=rulers.filter(r=>r.stateId==='zhou'||(r.stateId==='qin'&&r.end<256))
   .map(r=>r.stateId==='qin'?{...r,from:Math.min(255,r.start)}:r);
 const phases=chapters[volume].map(([year,name,note],i)=>({start:year,end:i+1<chapters[volume].length?chapters[volume][i+1][0]+1:last,name,note}));
 const events=snapshot.events.filter(e=>inside(e.year)).map(original=>{
   const row=sites.find(p=>p.key===original.id);
   assert(row,original.name);
   const {name:place,xy,modern}=sharedSite(original);
   return {...row,place,xy,modern,original,year:original.year,title:original.name,short:original.name,
     now:modern+'一带',paragraphs:geographyNotes[original.id]||original.story,tag:original.kind};
 });
 for(const [year,name,place,x,y,modern,ids,body] of chapters.additions){
   if(!inside(year))continue;
   events.push({key:'land'+year,year,title:name,short:name,place,modern,now:modern+'一带',xy:[x,y],
    ids:ids.split(','),paragraphs:[body],tag:'版图变迁',how:'取图中所述文献与地望。'});
 }
 events.sort((a,b)=>b.year-a.year);
 for(const e of events){
   city(e.modern);
   assert(e.ids.every(id=>states.some(s=>s.id===id)),e.title);
   assert(e.paragraphs.every(Boolean));
 }
 assert.equal(events.length,new Set(events.map(e=>e.key)).size);
 const overrides=[
  {state:'zhao',start:228,end:221,values:{name:'代'}},
  {state:'zhao',start:228,end:228,values:{king:'赵国余部'}},
  {state:'qin',start:221,end:221,values:{king:'秦王政称始皇帝'}},
  {state:'wei',start:241,end:221,values:{kind:'region'}}
 ];
 const zones=Object.fromEntries(places.map(p=>[p.id,areas.find(a=>a.owners.some(([,id])=>id===p.id)).points]));
 return {volume,title,overrides,timeline:true,start,last,states,places,variants,rulers,royals,phases,events,zones,areas,
  sites:spring?[['曲沃',111.52,35.65,745,680],['成周',112.54,34.71,770,511],['周原',107.88,34.44,770,476]]:
    [['巩',112.98,34.75,256,249],['即墨',119.99,36.98,284,280],['旧郢',112.18,30.43,278,221],['旧蓟',116.35,39.89,226,221]],
  scale:spring?[770,720,670,620,570,520,476]:[475,430,385,340,300,260,221],
  sources:snapshot.sources,rivers:base.rivers,geo:{...base.geo,minor:[]}};
}
