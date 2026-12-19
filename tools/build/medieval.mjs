import {core,sharedSite,polityKey} from './foundation.mjs';
import assert from 'node:assert/strict';
import {json,references} from './volume.mjs';
import time from '../../src/domain/period.js';

const towns=json('medieval-places');
const groups=json('medieval-states');
const regions=json('medieval-lands');
const refs={...references()};
for(const [id,[title,path]] of Object.entries(json('medieval-references'))){
  assert(!refs[id],id);
  refs[id]={id,title,url:'https://zh.wikisource.org/zh-hans/'+path};
}
const axis=year=>time.toAxis({era:'CE',year});
function keyFor(k){
  assert(Object.hasOwn(groups,k),'未登记的政权 '+k);
  return groups[k].id;
}
const modern=json('medieval-modern');
export function addModern(geo){
  for(const row of modern)if(!geo.cities.some(c=>c[0]===row[0]))geo.cities.push(row);
  return geo;
}
const labels={
  eh:[113,33],ca:[116.2,35.2],lb:[104,29.5],cw:[114.5,35.2],sh:[103.4,29.6],wu:[117.4,30.3],
  wj:[113.7,33.5],ej:[116.9,30.6],nw:[114.8,37.1],nq:[116,36.1],s:[110.3,33],t:[111.7,33.3],
  tb:[91.2,30.8],l:[117.6,42.5],bs:[113.7,33.4],ns:[116.6,29.9],jl:[116,37.8],
  my:[110,39],xs:[104.2,38.2],dl:[100.1,24.7],bo:[128.1,44.9]
};
// The map shows the year-end situation, including the year of displacement.
const interruptions=new Map(core.extensions.gaps.map(g=>[g.id,[{start:axis(g.lost),end:axis(g.restored-1)}]]));
const pretty=(k,name)=>({洛阳东:'洛阳',唐长安:'长安',上京临潢:'上京',上京会宁:'会宁府',渤海上京:'上京',羊苴咩城:'羊苴咩',高平晋:'高平',契丹故地:'潢水',辽西营:'营州'})[k]||name;
function location(k,year){
  const p=towns[k];
  assert(p&&year>=p.from&&year<=p.to,k+' '+year+' 地名超出时段');
  return p;
}
function forYears(changes,first,end){
  const before=changes.filter(([year])=>year<=first).at(-1);
  return [...(before?[before]:[]),...changes.filter(([year])=>year>first&&year<=end)];
}
export function medievalAtlas(volume,base,geo){
  const book=json(volume),up=json(volume+'-timeline');
  const {title,home}=book,{start,last}=up,first=1-start,end=1-last;
  const within=(a,b)=>a<=end&&b>=first;
  const general=book.general;
  assert(refs[general],general);
  const register=[];
  for(const [k,p] of Object.entries(towns)){
    if(!within(p.from,p.to))continue;
    assert(geo.cities.some(c=>c[0]===p.modern),p.modern);
    register.push({...p,id:p.id,start:axis(Math.max(first,p.from)),end:axis(Math.min(end,p.to)),source:general});
  }
  const states=[],places=[],variants=[],zones={};
  for(const [code,g] of Object.entries(groups)){
    if(!within(g.from,g.to))continue;
    assert(refs[g.source]&&g.seats[0].year===g.from,code);
    const id=g.id;
    const spans=interruptions.get(g.id)||[];
    states.push({id,name:g.seats[0].name,start:axis(Math.max(first,g.from)),fall:axis(g.to)-1,interruptions:spans});
    zones[id]=[];
    g.seats.forEach(({year,site,name},i)=>{
      const until=g.seats[i+1]?.year-1||g.to;
      assert(until>=year,code);
      if(!within(year,until))return;
      const p=location(site,year);
      location(site,until);
      const [x,y]=p.xy;
      const label=labels[code]||[x-.45,y+.77];
      const city=(site==='大都'&&year<1272)?'燕京':pretty(site,p.name);
      const v={state:id,site:p.id,name,city,xy:p.xy,modern:p.modern,now:p.now,source:g.source,
        info:g.info,basis:refs[g.source].title,label:code==='lb'&&year<214?[111.4,29.3]:
        code==='my'&&year<1260?[106.6,47.3]:code==='jl'&&year<1153?[126,46.5]:
        code==='ns'&&year>=1276?[114,23.8]:label,
        start:axis(Math.max(year,first)),end:axis(Math.min(until,end))};
      if(!places.some(p=>p.id===id))places.push({...v,id,color:g.color,kind:'city'});
      variants.push(v);
    });
  }
  const areas=[];
  for(const [name,{points,changes}] of Object.entries(regions)){
    const owners=forYears(changes,first,end).map(([y,k])=>[axis(y),k==='-'?'-':keyFor(k)]);
    if(owners.some(([,id])=>id!=='-'))areas.push({name,points,owners,sources:[general]});
  }
  const sources=[...up.sources,...Object.values(refs)];
  const events=book.events.map(row=>{
    const original=up.events.find(e=>e.id===row.entry);
    assert(row.entry?original&&row.year==null&&row.site==null:refs[row.source],row.title);
    const year=original?.year??axis(row.year);
    const p=location(original?sharedSite(original).key:row.site,1-year);
    const sourceIds=original?.sourceIds||[row.source];
    return {key:row.key,site:p.id,year,title:row.title,short:original?.name||row.title,
      place:p.name,xy:p.xy,now:p.now,modern:p.modern,ids:row.polities.map(keyFor),tag:original?.kind||'史事',
      paragraphs:[row.story],how:p.now+'。',original,sourceIds};
  });
  assert(up.events.every(e=>events.some(row=>row.key===e.id)),volume+' 史事遗漏');
  // Ming and Qing use the Southern Ming track for these Zheng tenures.
  const zheng=new Set(['ming-tenure-zheng-chenggong','ming-tenure-zheng-jing','ming-tenure-zheng-keshuang']);
  const rulers=up.rulers.map(r=>({...r,timelineId:r.stateId,
    stateId:zheng.has(r.id)?'zheng-taiwan':states.some(s=>s.id===r.stateId)?r.stateId:polityKey(volume,r.stateId),
    name:r.name.replace(/（.*?）/g,'')}));
  // Overlapping volumes share the earlier rulers until the Five Dynasties begin.
  if(volume==='five-dynasties'){
    const tang=json('sui-tang-timeline');
    for(const r of tang.rulers.filter(r=>r.stateId==='tang'&&r.end<=start)){
      rulers.push({...r,name:r.name.replace(/（.*?）/g,'')});
      for(const ref of tang.sources.filter(s=>r.sourceIds.includes(s.id)))
        if(!sources.some(s=>s.id===ref.id))sources.push(ref);
    }
  }
  const principal=new Set(book.principal.map(keyFor));
  const royals=rulers.filter(r=>principal.has(r.stateId));
  if(volume==='wei-jin-nan-bei')royals.push({name:'怀帝被俘，长安奉愍帝为太子',start:axis(312),end:axis(312)});
  const phases=book.phases.map(([year,name,note],i)=>({name,note,start:axis(year),end:book.phases[i+1]?axis(book.phases[i+1][0])+1:last}));
  const sites=register.map(s=>[s.name,...s.xy,s.start,s.end,s.id,s.major]);
  const reading='<h3>'+title+' · '+first+'—'+end+'年</h3><p>'+book.intro+'</p>'+
   '<h3>读图方法</h3><p>下方选择时期、按年移动或播放史事。重叠年份可从“查找年份与地名”进入相邻卷。色块标示主要活动区，按年末格局分阶段取年。白处包括未绘制或归属难定的地区。</p>'+
   '<h3>纪年和文献</h3><p>纪年据《中国朝代时间线》本卷。年内相继在位者并列。地名和地区变化综合参照'+refs[general].title+'等，各条史事另附出处。</p>';
  return {volume,title,start,last,dataset:volume,home,timeline:true,reading,states,places,variants,areas,zones,
    events,rulers,royals,sources,phases,sites,register,scale:book.scale.map(axis),rivers:base.rivers,geo:{...base.geo,minor:[]}};
}
