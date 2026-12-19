let directoryLabel,originById,marks;
function mountBook(){
  span=reading.book.start-reading.book.last;
  sections=reading.book.phases||reading.book.royals;
  directoryLabel=reading.book.west?'王世':'时期';
  $('directory').textContent=directoryLabel+'与史事 ▾';
  $('territory').textContent=reading.book.west?'分封关系':'版图变迁';
  $('modes').firstElementChild.textContent=reading.book.title+(reading.book.dataset?'形势':'列国');
  $('legend').firstElementChild.lastChild.textContent=reading.book.west?'封国与王畿':'主要势力范围';
  for(const [key,word] of [['streams','河道'],['wetlands','湖泽'],['coasts','岸带']]){
    $('legend').querySelector('[data-layer="'+key+'"]').lastChild.textContent=reading.book.last<1?'先秦'+word+'参照':'古'+word;
  }
  $('map').setAttribute('aria-label',reading.book.title+'地图，方向键平移，加减键缩放，Home 恢复全图');
  $('steps').setAttribute('aria-label','西周至清 · 当前为'+reading.book.title+'卷');
  $('reigns').setAttribute('aria-label',reading.book.west?'周王纪年':'历史分期');
  picker.value=reading.book.volume+'.html';
  for(const a of document.querySelectorAll('.volume a')){
    if(a.getAttribute('href')===picker.value)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  for(const key of ['scaleYears','ticks','reigns'])$(key).replaceChildren();
  originById=new Map(reading.book.places.map(p=>[p.id,p]));
  marks=reading.book.sites.map(site=>{
    addLabel('landmark',site.slice(1,3),site[0]);
    const label=labels.at(-1);
    if(site[5]){
      label.major=site[6];
      label.siteId=site[5];
      label.el.onclick=()=>showYear(reading.period.year,reading.chapter?.key,label.siteId,{focus:true});
    }
    return {site,label};
  });

  mountSections();
}
function updateMap(){
  $('landFocus').removeAttribute('d');
  paintPeriod(periodModel(reading.book,reading.period,originById));
  for(const {site,label} of marks)label.inactive=!reading.period.sites.includes(site);
  // The highlight is an association between places, not a reconstructed route.
  const pins=associationPoints(reading);
  const arc=$('association');
  if(pins.length){
    const [a,b]=pins.map(project);
    arc.setAttribute('d','M'+a+' Q'+[(a[0]+b[0])/2,(a[1]+b[1])/2-125]+' '+b);
  }else arc.setAttribute('d','');
}
$('streams').insertAdjacentHTML('beforebegin','<g id="westPins"><path id="association" stroke="#995138" stroke-dasharray="7 6" stroke-width="2.6" fill="none" vector-effect="non-scaling-stroke"/></g>');

function showYear(year,key,id,options={}){
  cancelNavigation();
  if(!options.play)stop();
  if(reading.period?.year!==year)$('status').textContent='';
  store.commit('year',chooseYear(reading.book,year,key,id,historicalPlace),options);
}
store.on('year',(_,options)=>{
  if(reading.place&&hiddenPolities.delete(reading.place.id)){
    if(reading.solo){reading.solo=null;hiddenPolities.clear()}
    domainStamp++;
  }
  updateMap();
  if(reading.place?.historical)layers.cities=true;
  if(reading.place&&!layers.nations&&!layers.cities)layers.nations=true;
  if(reading.chapter&&options.home)layers.sites=true;
  if(reading.mode==='modern'&&(reading.place||options.home||options.play))reading.mode='compare';
  if(reading.place&&options.focus)focusOn(reading.place);
});
store.on('year',({period:active})=>showDate(active.year));
store.on('year',()=>{renderEvents();refresh()});
store.on('year',(_,options)=>{
  if(!options.fromHash)saveLocation(currentHash(),options.replace);
});
function currentHash(){
  return '#year='+yearParam(reading.period.year)+(reading.chapter?'&event='+reading.chapter.key:'')+(reading.place?'&place='+reading.place.id:'');
}
function select(item){
  modal.close();
  if(item.key)showYear(item.year,item.key,null,{home:true});
  else showYear(reading.period.year,reading.chapter?.key,item.id,{focus:true});
}
readerHost.mount({
  start:mountBook,read:readWest,paths:true,select,stop,inspect:openDomains,year:showYear,navigate:goYear,
  async band(year,volume,polity){
    if(await goYear(year,volume)&&polity&&reading.period.active.has(polity)){
      $('legendMode').value='accent';
      hiddenPolities.clear();
      store.commit('legend',{accent:polity,solo:null});
      domainStamp++;refresh();
    }
  },
  refresh(){
    if(reading.book.west){
      colorFiefs();
      $('westPins').style.display=reading.mode!=='modern'&&layers.sites?'':'none';
    }
    refreshPolities();
  },
  resizeLegend(){
    if(reading.book.west)$('fiefKey').style.bottom=($('polityLegend').offsetHeight+23)+'px';
  }
});
