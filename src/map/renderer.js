const places=new Map(readerHost.data.places.map(p=>[p.id,p]));
const map=$('map');
function waterDefaults(profile){
  if(profile.modernBase===layers.modernBase)return;
  Object.assign(layers,profile);
  $('todayKey').lastChild.textContent=profile.modernBase?'现代水系参照':'今水系';
}
waterDefaults(readerHost.water);
const cities=geo.cities.map(([name,x,y,province,tier])=>({name,xy:[x,y],province,tier}));
function pairedCity(){
  const name=readerHost.city;
  return name&&cities.find(c=>c.name===name);
}
function setMode(next){
  reading.mode=next;
  if(reading.mode==='ancient')reading.targetCity=null;
  if(reading.mode!=='ancient'&&!layers.borders&&!layers.modernCities)layers.borders=layers.modernCities=true;
  refresh();
}
function locateCity(city){
  reading.targetCity=city;
  layers.modernCities=true;
  if(reading.mode==='ancient')setMode('compare');
  reading.view.set(...project(city.xy),Math.max(reading.view.frame.z,city.tier===3?1.32:.72));
  refresh();
}
function comparePair(){
  const item=readerHost.selected, city=pairedCity();
  const [x,y]=project(item.xy),[cx,cy]=project(city.xy);
  const {w,h}=reading.view.frame;
  reading.targetCity=city;
  layers.modernCities=true;
  layers[reading.place?'cities':'sites']=true;
  setMode('compare');
  reading.view.set((x+cx)/2,(y+cy)/2,Math.min(1.65,w*.58/Math.max(1,Math.abs(x-cx)),h*.52/Math.max(1,Math.abs(y-cy))));
  redraw();
}
$('national').onclick=()=>{
  if(reading.view.frame.preset==='national')reading.view.home();
  else {
    if(reading.mode==='ancient')setMode('compare');
    reading.view.nationwide();
  }
  reading.targetCity=null;redraw();
};
for(const btn of $('modes').children)btn.onclick=()=>setMode(btn.dataset.mode);
const areaPaths=new Map();
function mountAreas(){
  for(const path of areaPaths.values())path.remove();
  areaPaths.clear();
  for(const [id,points] of Object.entries(readerHost.data.zones)){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    const extra=landscape.outliers.filter(([country])=>country===id).map(([,pts])=>curve(pts,true));
    path.setAttribute('d',[points.length?curve(points,true):'',...extra].join(' '));
    path.setAttribute('fill',places.get(id).color);
    path.setAttribute('filter','url(#haze)');
    $('areas').append(path);
    areaPaths.set(id,path);
  }
  $('streams').innerHTML='<path d="'+geo.uplands+'" fill="none" stroke="#287f87" stroke-linejoin="round" style="stroke-width:calc(var(--weight) * 1.95px)"/>'+readerHost.data.rivers.map(([,points,width])=>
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
  const el=document.createElement(record||type==='landmark'&&readerHost.data.register?'button':'span');
  el.className=type;
  if(type==='city'||type==='site'){
    el.innerHTML='<i class="'+(type==='city'?'point':'')+'"></i><b>'+text+'</b>';
    if(record.kind==='region')el.classList.add('region');
  }else el.textContent=text;
  if(record){
    el.setAttribute('aria-label',type==='site'?record.title:record.name+' · '+record.city);
    el.onclick=()=>readerHost.select(record);
    if(type==='nation')nationLabels.set(record.id,el);
    if(type==='nation')el.style.setProperty('--tone','color-mix(in srgb,'+record.color+' 68%, #111 32%)');
  }else if(type!=='landmark')el.style.setProperty('--angle',angle+'deg');
  $('labels').append(el);
  const label={el,type,record,text,angle,xy:project(xy)};
  labels.push(label);
  return label;
}
function mountLabels(){
  for(const e of readerHost.data.events)addLabel('site',e.xy,e.place,e);
  for(const p of places.values())addLabel('nation',p.label,p.name,p);
  for(const p of places.values())addLabel('city',p.xy,p.city,p);
  for(const [name,x,y,angle] of readerHost.data.geo.water)addLabel('river',[x,y],name,null,angle);
  for(const [name,x,y,angle] of readerHost.data.geo.mountains)addLabel('land',[x,y],name,null,angle);
  for(const [name,x,y] of readerHost.data.geo.minor)addLabel('tiny',[x,y],name);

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
function mountMap(prior){
  for(const {el} of labels.splice(commonCount))el.remove();
  nationLabels.clear();places.clear();
  for(const p of readerHost.data.places)places.set(p.id,p);
  waterDefaults(readerHost.water);
  layers.fiefs=false;
  $('fiefKey').hidden=true;
  mountAreas();
  mountLabels();
  $('areas').append($('landFocus'));
  reading.view.resize(prior.w,prior.h);
  if(prior.preset==='national')reading.view.nationwide();
  else if(!prior.preset)reading.view.set(prior.x,prior.y,prior.z);
}
function draw(){
  const f=reading.view.frame;
  paintBase($('base'),f,layers,reading.mode);
  $('national').setAttribute('aria-pressed',f.preset==='national');
  $('national').lastElementChild.textContent=f.preset==='national'?(readerHost.hasStops?'返回全程':'返回中原'):'全国视野';
  $('earth').style.opacity=f.z<.14 ? .68 : 1;
  $('streams').style.setProperty('--weight',clamp(2.7,.52/f.z,2.2/f.z));
  $('earth').style.transform='translate('+f.left+'px,'+f.top+'px) scale('+f.z+')';
  const bar=scaleBar(f.y,f.z,f.w<580?70:95);
  $('scale').textContent=bar.km+' 公里';
  $('scale').style.width=bar.width+'px';
  $('minus').disabled=f.z<=f.min;
  $('plus').disabled=f.z>=f.max;
  readerHost.resizeLegend();
  layoutLabels(f);
}
let frame=0;
function redraw(){
  if(!readerHost.ready)return;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
}
function layerAvailable(key){
  if(key==='domains')return !continental&&domainRows.length>0&&reading.mode!=='modern';
  if(key==='relief'||(readerHost.hasStops&&key==='sites')||(layers.modernBase&&key==='modernWater'))return true;
  return ['modernCities','borders','modernWater'].includes(key)?reading.mode!=='ancient':reading.mode!=='modern';
}
for(const button of $('legend').children){
  const key=button.dataset.layer;
  button.onclick=()=>{
    layers[key]=!layers[key];
    refresh();
  };
}
function refresh(){
  if(!readerHost.ready)return;
  readerHost.refresh();
  if(!readerHost.hasLegend)for(const [id,path] of areaPaths)path.style.opacity=reading.place?.id===id ? .62 : .36;
  for(const btn of $('modes').children)btn.setAttribute('aria-pressed',btn.dataset.mode===reading.mode);
  for(const key of ['areas','streams'])$(key).style.display=layers[key]&&reading.mode!=='modern'?'':'none';
  for(const button of $('legend').children){
    const key=button.dataset.layer;
    button.hidden=!layerAvailable(key)||(button.id==='edgeKey'&&reading.mode==='compare')||
      (button.id==='gainKey'&&reading.mode!=='compare');
    button.setAttribute('aria-pressed',String(layers[key]));
    button.title=(layers[key]?'隐藏':'显示')+button.textContent;
  }
  $('legend').dataset.mode=reading.mode;
  $('legend').hidden=Array.from($('legend').children).every(item=>item.hidden);
  redraw();
}
function resize(){reading.view.resize(map.clientWidth,map.clientHeight);redraw()}
new ResizeObserver(resize).observe(map);
resize();
function paintPeriod({table,entries,regions}){
  setDomains(table,entries);
  for(const [id,{record,visible,polygons}] of regions){
    places.set(id,record);
    const path=areaPaths.get(id);
    if(!path)continue;
    path.style.display=visible?'':'none';
    path.setAttribute('fill',record.color);
    path.setAttribute('d',polygons.map(points=>curve(points,true)).join(' '));
  }
  for(const label of labels){
    if(label.type!=='nation'&&label.type!=='city')continue;
    const region=regions.get(label.record.id);
    const p=region.record,nation=label.type==='nation';
    label.inactive=!region.visible;
    label.record=p;
    label.scale=region.scale;
    label.xy=project(nation?region.label:p.xy);
    label.text=nation?p.name:p.city;
    const el=label.el;
    el.onclick=()=>readerHost.select(p);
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

const mapLayers=Object.freeze({
  get entries(){return domainRows.map(row=>row.record)},
  get table(){return domainTable},
  get continental(){return !!continental},
  invalidate(){domainStamp++},
  color(id,tone){
    areaPaths.get(id)?.setAttribute('fill',tone);
    nationLabels.get(id).style.setProperty('--tone','color-mix(in srgb,'+tone+' 74%, #111 26%)');
  },
  emphasis(id,visible,opacity,dim){
    const path=areaPaths.get(id);
    if(path){
      path.style.display=visible?'':'none';
      path.style.opacity=opacity;
    }
    nationLabels.get(id).style.opacity=dim?'.42':'1';
  }
});
