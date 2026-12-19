import {compareFoundation} from './tools/validate/shared.mjs';
import {validateArchitecture} from './tools/validate/architecture.mjs';
import {scriptsFor} from './tools/build/scripts.mjs';
import {historyCenter,kinds} from './tools/build/history.mjs';
import {packPath,unpackPath} from './tools/build/paths.mjs';
import {attachDomains} from './tools/build/domains.mjs';
import {identities,connectEvents,library,splitJourneys} from './tools/build/library.mjs';
import {medievalAtlas,addModern} from './tools/build/medieval.mjs';
import {chronologyAtlas} from './tools/build/han-data.mjs';
import {validateVolume} from './tools/build/volume.mjs';
import time from './src/domain/period.js';
import {journeyAtlas} from './tools/build/journeys.mjs';
import {easternAtlas} from './tools/build/east-data.mjs';
import {westernAtlas} from './tools/build/west-data.mjs';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {validate} from './tools/validate/validate.mjs';
validateArchitecture();
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n');
const data=JSON.parse(read('data/topics/atlas.json'));
const landscape=JSON.parse(read('data/geography/landscape.json'));
const water=JSON.parse(read('data/geography/hydrology.json'));
validate(data,landscape,water);
const geo=addModern(JSON.parse(read('data/geography/geography.json')));
if(geo.provinces.length!==34||geo.cities.length<340||!geo.coast||!geo.divisions)throw Error('地理数据不完整');
const files=['national-map.webp','region.webp','overview.webp','relief.webp','central.webp'];
const adapters={
 west:()=>westernAtlas(data,geo),
 east:id=>easternAtlas(id,data,geo),
 chronology:id=>chronologyAtlas(id,data,geo),
 medieval:id=>medievalAtlas(id,data,geo)
};
const periods={};
for(const {volume,adapter} of JSON.parse(read('data/polities/volumes.json'))){
 if(!/^[a-z][a-z-]*$/.test(volume)||periods[volume]||!Object.hasOwn(adapters,adapter))throw Error('分卷配置错误 '+volume);
 const v=validateVolume(adapters[adapter](volume));
 const prior=Object.values(periods).at(-1);
 if(v.volume!==volume||prior&&(v.start<prior.last-1||v.start>=prior.start))throw Error('年代缺口或顺序错误 '+volume);
 periods[volume]=v;
}
attachDomains(periods);
const persons=identities();
const events=connectEvents(periods,persons.people);
const journeys=journeyAtlas(periods,geo,landscape);
const {directory:libraryIndex,profiles,places}=library(periods,journeys,events,persons);
const center=historyCenter(periods,persons,events,journeys,places);
const agreement=compareFoundation(center);
console.log('共享资料核对通过',JSON.stringify({...agreement,windows:agreement.windows.length}));
if(!process.argv.includes('--check'))mkdirSync('dist/history',{recursive:true});
for(const kind of kinds){
  emit('history/'+kind+'.js','registerPack("db-'+kind+'",'+JSON.stringify([...center[kind].values()])+');\n');
}
if(process.argv.includes('--sqlite')){
  const {exportDatabases}=await import('./tools/build/sqlite.mjs');
  exportDatabases(center,process.argv.includes('--check'));
}
const volumes=[...Object.entries(periods),['journeys',journeys]];
function render(atlas){
 const timed=!!atlas.timeline;

 const page=atlas.journeys?'routes':timed?'timeline':'chengpu';
 let html=read('src/index.html');
 const current=atlas===data?journeys:atlas;
 const picker='<select id="volumePicker" aria-label="朝代与专题">'+volumes.map(([id,v])=>
    '<option value="'+id+'.html'+(v.journeys?'#catalog':'')+'"'+(v===current?' selected':'')+'>'+v.title+(v.timeline&&!v.journeys?' · '+time.westRange({start:v.start,end:v.last}):'')+'</option>').join('')+'</select>';
 const tabs='<div class="volume">'+picker+volumes.map(([path,v])=>'<a href="'+path+'.html'+(v.journeys?'#catalog':'')+'"'+(current===v?' aria-current="page"':'')+'>'+v.title+'</a>').join('')+'</div>';
 // The opening view of these two volumes uses the regional tile at desktop sizes.
 const preload=['west','spring'].includes(atlas.volume)?
   '<link rel="preload" href="region.webp" as="image" media="(min-width:960px) and (min-height:650px) and (max-height:1260px)">':'';
 html=html.replace('<!-- PERIODS -->',timed&&!atlas.journeys?tabs.replace(/(<option [^>]+>[^<·]+) · [^<]+/g,'$1'):tabs).replace('<!-- TERRAIN PRELOAD -->',preload);
 if(atlas.journeys){
   html=html.replace('<body>','<body class="journeys">')
    .replace('城濮之战 · 前632年','历史专题').replace('春秋列国地图','历史专题地图').replace('>春秋列国<','>古代列国<')
    .replace(/<button id="landscapes".*?<\/button>/,'<button id="catalog">专题目录 ▾</button>')
    .replace('查找地名</span>','查找专题</span>').replace('aria-label="查找地名"','aria-label="查找专题"')
    .replace('史事</button>','站点</button>').replace('活动中心示意','主要势力范围')
    .replace('<main>','<div id="topics" role="group" aria-label="专题分类"></div><main>')
    .replace(/<section id="steps".*?<\/section>/,()=>read('src/topics/strip.html'))
    .replace('前632年','').replace('周襄王二十年','');
 }else if(timed){
   if(atlas.last<1)html=html.replace('古河道</button>','先秦河道参照</button>').replace('古湖泽</button>','湖泽参照</button>').replace('古岸带</button>','岸带参照</button>');
   html=html.replace('<body>','<body class="west">')
     .replace('<article id="story"></article>',()=>read('src/reader/events.html'))
     .replace('<button id="layers"', '<a id="topicsLink" href="journeys.html#catalog">历史专题</a><button id="layers"')
     .replace('</nav>', '<button id="more" aria-expanded="false" aria-controls="options">更多 ▾</button></nav><div id="options" hidden><button id="database">历史资料库</button><button id="sharePage">复制链接</button><a href="https://chrunge.github.io/Chinese-Dynasty-Timeline/">中国朝代时间线 ↗</a></div>')
     .replace('城濮之战 · 前632年',atlas.title+'地图时间线')
     .replaceAll('查找地名','查找年份与地名')
     .replace('春秋列国地图',atlas.title+'地图').replace('>春秋列国<','>'+atlas.title+(atlas.dataset?'形势':'列国')+'<')
     .replace(/<button id="landscapes".*?<\/button>/, '<button id="directory">'+(atlas.west?'王世':'时期')+'与史事 ▾</button>')
     .replace(/<section id="steps".*?<\/section>/,()=>read('src/timeline/strip.html').replace('西周',atlas.title).replace('周王纪年',atlas.west?'周王纪年':'历史分期'))
     .replace('前632年',time.westYear(atlas.start)).replace('周襄王二十年',atlas.royals[0].name).replace('活动中心示意',atlas.west?'封国与王畿':'主要势力范围');
 }
 if(timed&&!atlas.journeys){
   html=html.replace('<link rel="preload" href="VOLUME.data.js"', '<link rel="preload" href="'+atlas.volume+'.territory.js" as="script">\n<link rel="preload" href="VOLUME.data.js"')
    .replace('<script src="VOLUME.data.js">','<script src="'+atlas.volume+'.territory.js"></script>\n<script src="VOLUME.data.js">');
 }
 return html.replace('/* STYLE */',()=>read('src/styles/map.css')+read('src/styles/library.css')+(atlas.journeys?read('src/styles/journeys.css'):timed?read('src/styles/volumes.css')+read('src/styles/timeline.css')+read('src/styles/workspace.css'):''))
 .replaceAll('VOLUME.data.js',(atlas.volume||'index')+'.data.js')
 .replace('/* APP */',()=>scriptsFor(page,read));
}
if(!process.argv.includes('--check'))mkdirSync('dist/packs',{recursive:true});
function pack(id,payload){
 assertPack(id);
 emit('packs/'+id+'.js','registerPack('+JSON.stringify(id)+','+JSON.stringify(payload)+');\n');
}
function assertPack(id){
 if(!/^[a-zA-Z0-9-]+$/.test(id))throw Error('资料包编号无效 '+id);
}
function emit(file,contents){
 if(process.argv.includes('--check')){
   if(read('dist/'+file)!==contents)throw Error('请重新生成 '+file);
 }else writeFileSync('dist/'+file,contents);
}
const eventNumber=new Map(Object.keys(libraryIndex.events).map((id,i)=>[id,i]));
// The zoomed ruler follows name changes and interruptions, including years where
// the centred era has not been loaded. It carries no event text or map coordinates.
function bandsFor(book){
 const intervals=[],tail=new Map();
 for(let year=book.start;year>=book.last;year--){
   for(const {name,color,id} of time.westPeriod(book,year).active.values()){
     const prior=tail.get(id);
     if(prior&&prior[1]===year+1&&prior[2]===name&&prior[3]===color)prior[1]=year;
     else {
       const row=[year,year,name,color,id];
       intervals.push(row);tail.set(id,row);
     }
   }
 }
 return intervals;
}
const directory=Object.values(periods).map(book=>{
 const {volume,title,start,last,events}=book;
 return {volume,title,start,last,bands:bandsFor(book),events:events.map(({year,key,eventId})=>[year,key,eventNumber.get(eventId)])};
});
// Keep the seven-way search directory small. Load a full record only when opened.
libraryIndex.lookup=Object.fromEntries(['polities','territories','sources'].map(kind=>[
  kind,[...center[kind].values()].map(({id,title,aliases})=>[id,title,...(aliases||[])])
]));
pack('library',libraryIndex);
for(const [book,payload] of Object.entries(profiles))pack('people-'+book,payload);
const placeIndex=places.rows;
// Store integer map paths as relative SVG segments, with no change to point precision.
function compactPath(path){
 return path.replace(/M(-?\d+),(-?\d+)((?: -?\d+,-?\d+)+)/g,(_,x,y,tail)=>{
   let relative='M'+x+','+y+'l';
   for(const point of tail.trim().split(' ')){
     const [a,b]=point.split(',').map(Number);
     relative+=(a-x)+','+(b-y)+' ';
     x=a;y=b;
   }
   return relative.trimEnd();
 });
}
const geometry={...geo,...water};
for(const key of Object.keys(geometry)){
 if(typeof geometry[key]==='string')geometry[key]=packPath(compactPath(geometry[key]));
}
emit('map-data.js',unpackPath.toString()+'\nconst geo='+JSON.stringify(geometry)+';\nfor(const key of Object.keys(geo))if(typeof geo[key]==="string")geo[key]=unpackPath(geo[key]);\nconst volumes='+JSON.stringify(directory)+';\nconst placeIndex='+JSON.stringify(placeIndex)+';\nconst placeGroups='+JSON.stringify(places.groups)+';\n');
for(const [name,atlas] of [...volumes,['index',data]]){
 const regions=atlas.timeline?{...landscape,outliers:[],scenes:[]}:landscape;
 if(atlas.timeline&&!atlas.journeys){
   // Both halves register independently. A late script cannot swap the displayed book.
   const {areas,zones,outposts,domains,...book}=atlas;
   const register=(table,value)=>'var '+table+'=globalThis.'+table+'||new Map();\n'+table+'.set("'+name+'",'+JSON.stringify(value)+');\n';
   emit(name+'.territory.js',register('territories',{areas,zones,outposts,domains}));
   emit(name+'.data.js',register('books',book)+
     'var landscape,atlas;\nlandscape??='+JSON.stringify(regions)+';\natlas??={...books.get("'+name+'"),...territories.get("'+name+'")};\n');
 }else emit(name+'.data.js','const landscape='+JSON.stringify(regions)+';\nconst atlas='+JSON.stringify(atlas.journeys?splitJourneys(atlas,pack):atlas)+';\n');
 const html=render(atlas);
 emit((atlas===data?'chengpu':name)+'.html',html);
 if(name==='west'){
   // Links shared before the time volumes existed used the home page for Chengpu.
   emit('index.html',html.replace('<head>',`<head>
<script>
{
 const keys=new URLSearchParams(location.hash.slice(1));
 if(keys.has('chapter')||keys.has('scene')||(keys.has('place')&&!keys.has('year')))
   location.replace('chengpu.html'+location.search+location.hash);
}
</script>`));
 }
}
for(const f of files){
 if(process.argv.includes('--check')){
   if(!readFileSync('data/geography/'+f).equals(readFileSync('dist/'+f)))throw Error('请重新生成 '+f);
 }else copyFileSync('data/geography/'+f,'dist/'+f);
}
console.log(volumes.map(([name,v])=>name+' '+(v.journeys?v.topics.length+' 篇':v.events.length+' 项')).join(' · '));
