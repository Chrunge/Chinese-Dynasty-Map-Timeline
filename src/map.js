const $=id=>document.getElementById(id);
const places=new Map(atlas.places.map(p=>[p.id,p]));
let view=camera(atlas.volume,atlas.home);
const map=$('map');
let chapter=atlas.events[atlas.timeline?0:1], place=null;
let scene=null,route=null;
const layers={domains:true,coasts:true,wetlands:true,modernWater:true,areas:true,relief:true,streams:true,nations:true,cities:true,sites:true,land:true,borders:true,modernCities:true};
// Keep the early reconstruction available without projecting it onto later maps.
function waterDefaults(volume){
  const modernBase=['yuan','ming','qing'].includes(volume);
  if(modernBase===layers.modernBase)return;
  Object.assign(layers,{modernBase,coasts:!modernBase,wetlands:!modernBase,streams:!modernBase,modernWater:true});
  $('todayKey').lastChild.textContent=modernBase?'现代水系参照':'今水系';
}
waterDefaults(atlas.volume);
let mode='ancient', targetCity=null;
const cities=geo.cities.map(([name,x,y,province,tier])=>({name,xy:[x,y],province,tier}));
const reference={taoqiu:'菏泽',chengpu:'菏泽',jiantu:'新乡',wen:'焦作',jin:'临汾',chu:'荆州',qin:'宝鸡',qi:'淄博',zhou:'洛阳',lu:'济宁',song:'商丘',wei:'安阳',cao:'菏泽',zheng:'郑州',chen:'周口',cai:'驻马店',xu:'许昌',ju:'日照',zhu:'济宁',yan:'北京',wu:'无锡',yue:'绍兴'};
function pairedCity(){
  const name=atlas.journeys?currentSite().modern:atlas.timeline?(place||chapter)?.modern:reference[place?.id||chapter.key];
  return name&&cities.find(c=>c.name===name);
}
function setMode(next){
  mode=next;
  if(mode==='ancient')targetCity=null;
  if(mode!=='ancient'&&!layers.borders&&!layers.modernCities)layers.borders=layers.modernCities=true;
  refresh();
}
function locateCity(city){
  targetCity=city;
  layers.modernCities=true;
  if(mode==='ancient')setMode('compare');
  view.set(...project(city.xy),Math.max(view.frame.z,city.tier===3?1.32:.72));
  refresh();
}
function comparePair(){
  const item=atlas.journeys?currentSite():place||chapter, city=pairedCity();
  const [x,y]=project(item.xy),[cx,cy]=project(city.xy);
  const {w,h}=view.frame;
  targetCity=city;
  layers.modernCities=true;
  layers[place?'cities':'sites']=true;
  setMode('compare');
  view.set((x+cx)/2,(y+cy)/2,Math.min(1.65,w*.58/Math.max(1,Math.abs(x-cx)),h*.52/Math.max(1,Math.abs(y-cy))));
  redraw();
}
$('national').onclick=()=>{
  if(view.frame.preset==='national')view.home();
  else {
    if(mode==='ancient')setMode('compare');
    view.nationwide();
  }
  targetCity=null;redraw();
};
for(const btn of $('modes').children)btn.onclick=()=>setMode(btn.dataset.mode);
const hiddenPolities=new Set();
let accent=null;
const areaPaths=new Map();
function mountAreas(){
  for(const path of areaPaths.values())path.remove();
  areaPaths.clear();
  for(const [id,points] of Object.entries(atlas.zones)){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    const extra=landscape.outliers.filter(([country])=>country===id).map(([,pts])=>curve(pts,true));
    path.setAttribute('d',[points.length?curve(points,true):'',...extra].join(' '));
    path.setAttribute('fill',places.get(id).color);
    path.setAttribute('filter','url(#haze)');
    $('areas').append(path);
    areaPaths.set(id,path);
  }
  $('streams').innerHTML='<path d="'+geo.uplands+'" fill="none" stroke="#287f87" stroke-linejoin="round" style="stroke-width:calc(var(--weight) * 1.95px)"/>'+atlas.rivers.map(([,points,width])=>
    '<path d="'+curve(points)+'" fill="none" stroke="#167986" opacity=".91" stroke-linecap="round" style="stroke-width:calc(var(--weight) * '+width+'px)"/>'
  ).join('');
}
mountAreas();
for(const [key] of terrainTiles){
  const img=$(key);
  img.onerror=()=>$('warning').hidden=false;
  img.onload=()=>redraw();
  if(img.hasAttribute('src')&&img.complete&&!img.naturalWidth)img.onerror();
}

const labels=[], nationLabels=new Map();
function addLabel(type,xy,text,record,angle=0){
  const el=document.createElement(record||type==='landmark'&&atlas.register?'button':'span');
  el.className=type;
  if(type==='city'||type==='site'){
    el.innerHTML='<i class="'+(type==='city'?'point':'')+'"></i><b>'+text+'</b>';
    if(record.kind==='region')el.classList.add('region');
  }else el.textContent=text;
  if(record){
    el.setAttribute('aria-label',type==='site'?record.title:record.name+' · '+record.city);
    el.onclick=()=>select(record);
    if(type==='nation')nationLabels.set(record.id,el);
    if(type==='nation')el.style.setProperty('--tone','color-mix(in srgb,'+record.color+' 68%, #111 32%)');
  }else if(type!=='landmark')el.style.setProperty('--angle',angle+'deg');
  $('labels').append(el);
  labels.push({el,type,record,text,angle,xy:project(xy)});
}
function mountLabels(){
  for(const e of atlas.events)addLabel('site',e.xy,e.place,e);
  for(const p of places.values())addLabel('nation',p.label,p.name,p);
  for(const p of places.values())addLabel('city',p.xy,p.city,p);
  for(const [name,x,y,angle] of atlas.geo.water)addLabel('river',[x,y],name,null,angle);
  for(const [name,x,y,angle] of atlas.geo.mountains)addLabel('land',[x,y],name,null,angle);
  for(const [name,x,y] of atlas.geo.minor)addLabel('tiny',[x,y],name);

}

for(const [name,x,y] of landscape.wetlands)addLabel('wetland',[x,y],name);
for(const [name,x,y,angle] of landscape.modernNames)addLabel('modernRiver',[x,y],name,null,angle);
for(const [name,x,y] of geo.provinces)addLabel('province',[x,y],name);
for(const [name,x,y] of [['渤海',119.6,38.6],['黄海',123.6,35],['东海',125,28],['南海',114.3,13.4]])addLabel('ocean',[x,y],name);
for(const [name,x,y] of [['西沙群岛',111.8,16.5],['南沙群岛',114.4,9.6],['中沙群岛',114.4,15.7],['东沙群岛',116.8,20.7]])addLabel('islands',[x,y],name);
for(const city of cities){
  const el=document.createElement('button');
  el.className=city.tier===3?'today county':'today';
  el.innerHTML='<i></i><b>'+city.name+'</b>';
  el.setAttribute('aria-label','现代城市 · '+city.name);
  el.onclick=()=>locateCity(city);
  el.hidden=true;
  $('labels').append(el);
  labels.push({el,type:'today',record:city,text:city.name,xy:project(city.xy)});
}
const commonCount=labels.length;
mountLabels();
function mountMap(book){
  const prior=view.frame;
  for(const {el} of labels.splice(commonCount))el.remove();
  nationLabels.clear();places.clear();
  hiddenPolities.clear();accent=null;solo=null;
  atlas=book;
  for(const p of atlas.places)places.set(p.id,p);
  chapter=place=targetCity=null;
  waterDefaults(atlas.volume);
  layers.fiefs=false;
  $('fiefKey').hidden=true;
  mountAreas();
  mountLabels();
  $('areas').append($('landFocus'));
  view=camera(atlas.volume,atlas.home);
  view.resize(prior.w,prior.h);
  if(prior.preset==='national')view.nationwide();
  else if(!prior.preset)view.set(prior.x,prior.y,prior.z);
}
function layoutLabels({w,h,left,top,z}){
  const narrow=w<580, compact=matchMedia('(max-width:780px)').matches;
  // Reserve the tools and occupied text rectangles in screen pixels.
  const used=[[0,0,narrow?43:62,narrow?68:88],compact?[w-127,0,w,55]:[w-69,0,w,158],
    [0,h-(narrow?66:96),Math.min(w-90,550),h],[w-125,h-48,w,h]];
  if(atlas.timeline&&!atlas.journeys){
    const legend=$('polityLegend'),card=$('mapNote');
    used[2]=[0,h-legend.offsetHeight-22,legend.offsetWidth+24,h];
    used[1]=[w-70,0,w,202];
    if(!card.hidden&&!compact)used.push([70,8,86+card.offsetWidth,24+card.offsetHeight]);
  }else if(!compact)used.push([68,0,480,72]);
  function fits(x,y,a,b){
    return x>=2&&y>=2&&x+a<=w-2&&y+b<=h-2&&
      !used.some(([l,t,r,d])=>x<r&&x+a>l&&y<d&&y+b>t);
  }
  function occupy(x,y,a,b,pad=2){used.push([x-pad,y-pad,x+a+pad,y+b+pad])}
  if(atlas.journeys)layoutStops({w,h,left,top,z},fits,occupy);
  const ref=targetCity||pairedCity();
  const rank=l=>{
    if(place&&l.siteId===place.id)return -3;
    if(place&&l.record===place)return l.type==='city'?-2:-1;
    if(chapter&&l.record===chapter)return 0;
    if(l.record===ref&&!scene&&z>.12)return 1;
    if(l.type==='province'&&z<.145)return 2;
    if(l.type==='today'&&l.record.tier===1)return 4;
    if(l.type==='today')return l.record.tier===3?8:6;
    if(l.type==='wetland')return 3.5;
    if(l.type==='river'||l.type==='modernRiver')return 5.5;
    if(l.type==='nation'||l.type==='site')return 3;
    if(l.type==='city')return 5;
    if(l.type==='landmark')return l.major?5.1:5.2;
    return 7;
  };
  let domainsPlaced=false;
  for(const l of labels.slice().sort((a,b)=>rank(a)-rank(b))){
    if(!domainsPlaced&&rank(l)>3){
      layoutDomains({w,h,left,top,z},fits,occupy);
      domainsPlaced=true;
    }
    const {el,type,record:p,text,angle,xy}=l;
    if(atlas.timeline&&(l.inactive||((type==='nation'||type==='city')&&hiddenPolities.has(p.id))||(type==='site'&&p!==chapter))){el.hidden=true;continue}
    const active=!!chapter&&p===chapter, chosen=!!place&&p===place;
    let x=left+xy[0]*z, y=top+xy[1]*z;
    if(type==='landmark'){
      const primary=place&&place.id===l.siteId;
      el.classList.toggle('selected',!!primary);
      const a=text.length*14+21;
      el.hidden=mode==='modern'||!layers.cities||(!primary&&z<(l.major ? .09 : .17))||!fits(x-a/2,y-10,a,20);
      if(!el.hidden){el.style.left=x+'px';el.style.top=y+'px';occupy(x-a/2,y-10,a,20)}
      continue;
    }
    if(type==='today'){
      const primary=p===targetCity||(p===ref&&!scene&&mode==='compare');
      if(mode==='ancient'||!layers.modernCities||x<6||x>w-6||y<6||y>h-6||
          (!primary&&z<(p.tier===1 ? .115 : p.tier===3 ? .70 : .255))||(primary&&!targetCity&&z<.13)){
        el.hidden=true;continue;
      }
      const a=text.length*13+10,b=21;
      const free=fits(x-5,y-5,10,10);
      if(!free&&!primary){el.hidden=true;continue}
      const gap=free?7:23;
      const candidates=[[gap,-10],[-a-gap,-10],[-a/2,gap],[-a/2,-b-gap],[gap,gap],[-a-gap,-b-gap]];
      const pos=candidates.find(([dx,dy])=>fits(x+dx,y+dy,a,b));
      if(!pos){el.hidden=true;continue}
      el.hidden=false;
      el.classList.toggle('primary',primary);
      el.style.left=x+'px';el.style.top=y+'px';
      el.lastElementChild.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
      el.firstElementChild.hidden=false;
      if(free)occupy(x-5,y-5,10,10);
      occupy(x+pos[0],y+pos[1],a,b);
      continue;
    }
    if(type==='wetland'||type==='modernRiver'){
      const now=type==='modernRiver';
      const a=text.length*15+7,b=19;
      if((now?((mode==='ancient'&&!layers.modernBase)||!layers.modernWater):(mode==='modern'||!layers.wetlands))||
        z<(now ? .19 : .225)||!fits(x-a/2,y-b/2,a,b)){
        el.hidden=true;continue;
      }
      el.hidden=false;el.style.left=x+'px';el.style.top=y+'px';
      occupy(x-a/2,y-b/2,a,b);continue;
    }
    if(type==='islands'){
      el.hidden=mode==='ancient'||!layers.borders||z<.10||!fits(x-25,y-17,50,14);
      if(!el.hidden){el.style.left=x+'px';el.style.top=(y-10)+'px';occupy(x-25,y-17,50,14)}
      continue;
    }
    if(type==='province'||type==='ocean'){
      const ocean=type==='ocean';
      const a=text.length*(ocean?22:14)+2,b=ocean?20:16;
      if(!ocean&&z<.14&&!fits(x-a/2,y-b/2,a,b)){
        const shifts=[[0,6],[0,-6],[6,0],[-6,0],[8,6],[-8,-6],[-8,6],[8,-6]];
        const offset=shifts.find(([dx,dy])=>fits(x+dx-a/2,y+dy-b/2,a,b));
        if(offset){x+=offset[0];y+=offset[1]}
      }
      if((!ocean&&(mode==='ancient'||!layers.borders||z>.49))||!fits(x-a/2,y-b/2,a,b)){
        el.hidden=true;continue;
      }
      el.hidden=false;el.style.left=x+'px';el.style.top=y+'px';
      occupy(x-a/2,y-b/2,a,b);continue;
    }
    const layer={nation:'nations',city:'cities',site:'sites',river:'streams'}[type]||'land';
    if(mode==='modern'||(z<(atlas.home||atlas.journeys ? .075 : .11)&&!active&&!chosen)||!layers[layer]||x<0||x>w||y<0||y>h||
       (type==='site'&&!active&&z<.61)||(type==='tiny'&&z<.68)){
      el.hidden=true;continue;
    }
    el.classList.toggle('chosen',chosen);
    el.classList.toggle('here',active);
    el.style.left=x+'px';el.style.top=y+'px';
    if(type==='site'||type==='city'){
      const site=type==='site';
      const r=active?(z>=1.2?13:17):site?13:chosen?10:p.kind==='region'?8:6;
      if(!fits(x-r,y-r,r*2,r*2)){el.hidden=true;continue}
      el.hidden=false;
      const a=text.length*(active?18:14)+(site?22:2),b=site?30:18, gap=r+5;
      const offsets=[[gap,-b/2],[-gap-a,-b/2],[-a/2,-gap-b],[-a/2,gap]];
      if(active)offsets.unshift(offsets.splice(2,1)[0]);
      const duplicate=!site&&p.city===p.name&&(chosen?layers.nations:!nationLabels.get(p.id).hidden);
      const pos=!duplicate&&offsets.find(([dx,dy])=>fits(x+dx,y+dy,a,b));
      const name=el.lastElementChild;
      name.hidden=!pos;
      if(pos){
        name.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
        occupy(x+pos[0],y+pos[1],a,b);
      }
      occupy(x-r,y-r,2*r,2*r);
    }else{
      const nation=type==='nation';
      const large=nation&&(atlas.timeline?(atlas.west?p.id==='zhou':p.lands.length>=3):['qin','jin','qi','chu'].includes(p.id));
      const size=clamp(Math.round(z*78),narrow?23:28,44)*(large?1:nation&&['xu','zhu','ju','cao'].includes(p.id) ? .61 : .75);
      const rad=angle*Math.PI/180;
      const a=nation?size*text.length+1:Math.abs(Math.cos(rad))*text.length*19+16;
      const b=nation?size+1:Math.abs(Math.sin(rad))*text.length*19+18;
      if(nation&&!fits(x-a/2,y-b/2,a,b)){
        const shifts=[[0,6],[0,-6],[-7,0],[7,0],[7,7],[-7,7],[7,-7],[-7,-7]];
        if(atlas.timeline)shifts.push([0,-14],[0,14],[14,0],[-14,0]);
        const shift=shifts.find(([dx,dy])=>fits(x+dx-a/2,y+dy-b/2,a,b));
        if(shift){x+=shift[0];y+=shift[1];el.style.left=x+'px';el.style.top=y+'px'}
      }
      if(!fits(x-a/2,y-b/2,a,b)){el.hidden=true;continue}
      if(nation)el.style.setProperty('--size',size+'px');
      el.hidden=false;
      occupy(x-a/2,y-b/2,a,b);
    }
  }
}
function draw(){
  const f=view.frame;
  paintBase($('base'),f,layers,mode);
  $('national').setAttribute('aria-pressed',f.preset==='national');
  $('national').lastElementChild.textContent=f.preset==='national'?(atlas.journeys?'返回全程':'返回中原'):'全国视野';
  $('earth').style.opacity=f.z<.14 ? .68 : 1;
  $('streams').style.setProperty('--weight',clamp(2.7,.52/f.z,2.2/f.z));
  $('earth').style.transform='translate('+f.left+'px,'+f.top+'px) scale('+f.z+')';
  const bar=scaleBar(f.y,f.z,f.w<580?70:95);
  $('scale').textContent=bar.km+' 公里';
  $('scale').style.width=bar.width+'px';
  $('minus').disabled=f.z<=f.min;
  $('plus').disabled=f.z>=f.max;
  if(atlas.west)$('fiefKey').style.bottom=($('polityLegend').offsetHeight+23)+'px';
  layoutLabels(f);
}
let frame=0;
function redraw(){
  if(atlas.journeys&&!route)return;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
}
function layerAvailable(key){
  if(key==='domains')return !continental&&domainRows.length>0&&mode!=='modern';
  if(key==='relief'||(atlas.journeys&&key==='sites')||(layers.modernBase&&key==='modernWater'))return true;
  return ['modernCities','borders','modernWater'].includes(key)?mode!=='ancient':mode!=='modern';
}
for(const button of $('legend').children){
  const key=button.dataset.layer;
  button.onclick=()=>{
    layers[key]=!layers[key];
    refresh();
  };
}
function refresh(){
  if(atlas.journeys&&!route)return;
  if(atlas.west)colorFiefs();
  if(atlas.timeline&&!atlas.journeys)refreshPolities();
  else for(const [id,path] of areaPaths)path.style.opacity=place?.id===id ? .62 : .36;
  for(const btn of $('modes').children)btn.setAttribute('aria-pressed',btn.dataset.mode===mode);
  if(atlas.west)$('westPins').style.display=mode!=='modern'&&layers.sites?'':'none';
  for(const key of ['areas','streams'])$(key).style.display=layers[key]&&mode!=='modern'?'':'none';
  for(const button of $('legend').children){
    const key=button.dataset.layer;
    button.hidden=!layerAvailable(key)||(button.id==='edgeKey'&&mode==='compare')||
      (button.id==='gainKey'&&mode!=='compare');
    button.setAttribute('aria-pressed',String(layers[key]));
    button.title=(layers[key]?'隐藏':'显示')+button.textContent;
  }
  $('legend').dataset.mode=mode;
  $('legend').hidden=Array.from($('legend').children).every(item=>item.hidden);
  redraw();
}
function resize(){view.resize(map.clientWidth,map.clientHeight);redraw()}
new ResizeObserver(resize).observe(map);
resize();
function zoomBy(factor){
  const {w,h}=view.frame;
  view.move(factor,w/2,h/2);redraw();
}
function focusOn(record,close=false){
  const {z}=view.frame;
  view.set(...project(record.xy),Math.max(z,close ? .82 : .29));
  redraw();
}
$('plus').onclick=()=>zoomBy(1.42);
$('minus').onclick=()=>zoomBy(1/1.42);
$('home').onclick=()=>{view.home();redraw()};
map.onkeydown=e=>{
  const offsets={ArrowLeft:[65,0],ArrowRight:[-65,0],ArrowDown:[0,-65],ArrowUp:[0,65]};
  if(offsets[e.key])view.move(1,0,0,...offsets[e.key]);
  else if(['+','='].includes(e.key))zoomBy(1.42);
  else if(e.key==='-')zoomBy(1/1.42);
  else if(e.key==='Home')view.home();
  else return;
  e.preventDefault();redraw();
};
map.addEventListener('wheel',e=>{
  e.preventDefault();
  const box=map.getBoundingClientRect();
  const delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?box.height:1);
  view.move(Math.exp(-clamp(delta,-250,250)*.0022),e.clientX-box.left,e.clientY-box.top);
  redraw();
},{passive:false});

const pointers=new Map();
let dragged=false, start;
function gesture(){
  const [a,b=a]=pointers.values();
  return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y)||1];
}
function pointer(e){
  const box=map.getBoundingClientRect();
  return {x:e.clientX-box.left,y:e.clientY-box.top};
}
map.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('#tools,#switches,#legend,#mapNote,#polityLegend')||pointers.size>=2)return;
  if(!pointers.size){dragged=false;start=pointer(e)}
  pointers.set(e.pointerId,pointer(e));
  e.target.setPointerCapture(e.pointerId);
};
map.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const pos=pointer(e);
  if(!dragged&&pointers.size===1&&Math.hypot(pos.x-start.x,pos.y-start.y)<4)return;
  dragged=true;map.classList.add('panning');
  const [x,y,d]=gesture();
  pointers.set(e.pointerId,pos);
  const [u,v,next]=gesture();
  view.move(next/d,x,y,u,v);redraw();
};
map.onpointerup=map.onpointercancel=map.onlostpointercapture=e=>{
  pointers.delete(e.pointerId);
  if(!pointers.size)map.classList.remove('panning');
};
map.addEventListener('click',e=>{
  if(dragged&&e.detail&&!e.target.closest('#tools,#switches,#legend,#mapNote,#polityLegend'))e.stopPropagation();
},true);

function applyPeriod(period,originById,records=atlas){
  setDomains(records.domains,period);
  for(const [id,original] of originById){
    const region=period.active.get(id),p=region||original;
    places.set(id,p);
    const path=areaPaths.get(id);
    if(path){
      path.style.display=region?'':'none';
      const shape=region&&records.west&&(p.zone||records.zones[id]);
      let outline=shape?curve(shape,true):'';
      path.setAttribute('fill',p.color);
      for(const land of region?.lands||[])outline+=' '+curve(land.points,true);
      path.setAttribute('d',outline);
    }
  }
  for(const label of labels){
    if(label.type!=='nation'&&label.type!=='city')continue;
    const p=places.get(label.record.id),nation=label.type==='nation';
    label.inactive=!period.active.has(p.id);
    label.record=p;
    const mapped=nation&&domainRows.find(row=>row.record.state===p.id&&row.record.kind==='map'&&row.record.label);
    label.xy=project(nation?(mapped?.record.label||p.label):p.xy);
    label.text=nation?p.name:p.city;
    const el=label.el;
    el.onclick=()=>select(p);
    el.setAttribute('aria-label',p.name+' · '+p.city);
    if(nation){
      el.textContent=label.text;
      el.style.setProperty('--tone','color-mix(in srgb,'+p.color+' 68%, #111 32%)');
    }
    else{
      el.classList.toggle('region',p.kind==='region');
      el.lastElementChild.textContent=p.city;
    }
  }
}
