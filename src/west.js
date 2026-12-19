const main=document.querySelector('main');
const dot=p=>'<i class="dot" style="--tone:'+(layers.fiefs?relations[fiefAt(p.id)[0]]:p.color)+'"></i>';
const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+' ↗</a>';
const indexOfYear=y=>atlas.start-y;
let span,sections,directoryLabel,originById,marks;
const polityName=(id,year=period.year)=>atlas.variants.find(v=>v.state===id&&v.start>=year&&v.end<=year)?.name||originById.get(id)?.name||id;
function viableYear(id,year){
  const s=atlas.states.find(p=>p.id===id);
  const initial=Math.min(atlas.start,s.start);
  const y=Math.max(atlas.last,(s.fall??atlas.last-1)+1,Math.min(initial,year));
  const gap=s.interruptions?.find(g=>g.start>=y&&g.end<=y);
  return gap?gap.start+1:y;
}
const percent=y=>100*indexOfYear(y)/span+'%';
let period,clock=null;
function mountBook(){
  span=atlas.start-atlas.last;
  sections=atlas.phases||atlas.royals;
  directoryLabel=atlas.west?'王世':'时期';
  $('directory').textContent=directoryLabel+'与史事 ▾';
  $('territory').textContent=atlas.west?'分封关系':'版图变迁';
  $('modes').firstElementChild.textContent=atlas.title+(atlas.dataset?'形势':'列国');
  $('legend').firstElementChild.lastChild.textContent=atlas.west?'封国与王畿':'主要势力范围';
  for(const [key,word] of [['streams','河道'],['wetlands','湖泽'],['coasts','岸带']]){
    $('legend').querySelector('[data-layer="'+key+'"]').lastChild.textContent=atlas.last<1?'先秦'+word+'参照':'古'+word;
  }
  $('map').setAttribute('aria-label',atlas.title+'地图，方向键平移，加减键缩放，Home 恢复全图');
  $('steps').setAttribute('aria-label','西周至清 · 当前为'+atlas.title+'卷');
  $('reigns').setAttribute('aria-label',atlas.west?'周王纪年':'历史分期');
  picker.value=atlas.volume+'.html';
  for(const a of document.querySelectorAll('.volume a')){
    if(a.getAttribute('href')===picker.value)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  for(const key of ['scaleYears','ticks','reigns'])$(key).replaceChildren();
  originById=new Map(atlas.places.map(p=>[p.id,p]));
  marks=atlas.sites.map(site=>{
    addLabel('landmark',site.slice(1,3),site[0]);
    const label=labels.at(-1);
    if(site[5]){
      label.major=site[6];
      label.siteId=site[5];
      label.el.onclick=()=>showYear(period.year,chapter?.key,label.siteId,{focus:true});
    }
    return {site,label};
  });

  $('year').max=span;
  $('year').oninput=()=>showYear(atlas.start-Number($('year').value),null,place?.id,{replace:true});
  for(const year of atlas.scale){
    const b=document.createElement('button');
    b.textContent=yearLabel(year);b.style.left=percent(year);
    b.onclick=()=>showYear(year);
    $('scaleYears').append(b);
  }
  for(const year of new Set(atlas.events.map(e=>e.year))){
    const tick=document.createElement('i');tick.style.left=percent(year);tick.title=westYear(year);$('ticks').append(tick);
  }
  for(const [i,r] of sections.entries()){
    const btn=document.createElement('button');
    btn.textContent=r.name.replace(/^周/,'').replace('行政','');
    btn.dataset.index=i;
    btn.title=r.name+' · '+westRange(r);
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=()=>showYear(r.start);
    $('reigns').append(btn);
  }
}
function updateMap(){
  $('landFocus').removeAttribute('d');
  applyPeriod(period,originById);
  for(const {site,label} of marks)label.inactive=!period.sites.includes(site);
  // The highlight is an association between places, not a reconstructed route.
  const capital=places.get('zhou');
  const pins=!atlas.west?[]:chapter?.key==='e9'?[[108.76,34.18],chapter.xy]:[capital.xy,chapter?.xy];
  const arc=$('association');
  if(pins[1]&&Math.hypot(pins[0][0]-pins[1][0],pins[0][1]-pins[1][1])>1.2&&!place){
    const [a,b]=pins.map(project);
    arc.setAttribute('d','M'+a+' Q'+[(a[0]+b[0])/2,(a[1]+b[1])/2-125]+' '+b);
  }else arc.setAttribute('d','');
}
$('streams').insertAdjacentHTML('beforebegin','<g id="westPins"><path id="association" stroke="#995138" stroke-dasharray="7 6" stroke-width="2.6" fill="none" vector-effect="non-scaling-stroke"/></g>');

function nearby(direction){
  const i=atlas.events.indexOf(chapter);
  if(i>=0)return atlas.events[i+direction];
  return direction>0?atlas.events.find(e=>e.year<period.year):atlas.events.findLast(e=>e.year>period.year);
}
function stop(){
  clearTimeout(clock);clock=null;
  $('play').setAttribute('aria-label','播放史事');$('play').title='播放史事';
  $('play').querySelector('path').setAttribute('d','M7 4L20 12L7 20Z');
}
function showYear(year,key,id,options={}){
  cancelNavigation();
  if(!options.play)stop();
  if(period?.year!==year)$('status').textContent='';
  period=westPeriod(atlas,year);
  chapter=period.events.find(e=>e.key===key)||period.events[0]||null;
  const historic=atlas.register?.find(g=>g.id===id&&year<=g.start&&year>=g.end);
  place=period.active.get(id)||(historic?historicalPlace(historic):null);
  targetCity=null;
  if(place&&hiddenPolities.delete(place.id)){
    if(solo){solo=null;hiddenPolities.clear()}
    domainStamp++;
  }
  updateMap();
  if(historic)layers.cities=true;
  if(place&&!layers.nations&&!layers.cities)layers.nations=true;
  if(chapter&&options.home)layers.sites=true;
  if(mode==='modern'&&(place||options.home||options.play))mode='compare';
  if(place&&options.focus)focusOn(place);
  const kings=period.kings.map(r=>r.name).join('、');
  $('year').value=indexOfYear(year);
  $('year').setAttribute('aria-valuetext',westYear(year)+' '+kings);
  $('track').style.setProperty('--pos',percent(year));
  $('yearReadout').value=westYear(year);
  $('date').querySelector('strong').textContent=(chapter?.original?.approx&&year<=841?'约':'')+westYear(year);
  $('date').querySelector('span').textContent=kings;
  $('date').querySelector('span').title=kings;
  updateControls();drawAxis(true);
  for(const btn of $('reigns').children){
    const section=sections[+btn.dataset.index];
    const active=year<=section.start&&year>=section.end;
    btn.classList.toggle('current',active);
    btn.setAttribute('aria-current',String(active));
  }
  renderEvents();refresh();
  if(!options.fromHash)saveLocation(currentHash(),options.replace);
}
function currentHash(){
  return '#year='+yearParam(period.year)+(chapter?'&event='+chapter.key:'')+(place?'&place='+place.id:'');
}
function select(item){
  modal.close();
  if(item.key)showYear(item.year,item.key,null,{home:true});
  else showYear(period.year,chapter?.key,item.id,{focus:true});
}
function westSearchTerms(id){
  const p=originById.get(id);
  return [p.name,p.city,...(atlas.fiefs?.[id]||[]),id==='jin'?'晋国':null,...atlas.variants.filter(c=>c.state===id).flatMap(c=>[c.city,c.name]),
    ...atlas.rulers.filter(r=>r.stateId===id).map(r=>r.name)];
}
function westFound(item,query){
  modal.close();
  if(item.key)return select(item);
  const ruler=query&&atlas.rulers.find(r=>r.stateId===item.id&&r.name===query);
  const variant=query&&atlas.variants.find(r=>r.state===item.id&&(r.city===query||r.name===query));
  const start=atlas.states.find(s=>s.id===item.id).start;
  const target=ruler?.start??(item.name===query&&period.active.has(item.id)?period.year:variant?.start)??((query===originById.get(item.id).city&&query!==item.city)?start:Math.min(period.year,start));
  const year=viableYear(item.id,target);
  showYear(year,year===period.year?chapter?.key:null,item.id,{focus:true});
}
function yearLinks(items){
  return items.map(e=>'<button data-key="'+e.key+'"'+(e===chapter&&!place?' aria-current="true"':'')+'>'+e.title+'</button>').join('');
}
function renderWest(){
  const {year,kings,events,active}=period;
  const item=place||chapter;
  const label=place?.historical?place.name:place?place.name+(place.name===place.city?'地':' · '+place.city):chapter?.title||period.phase?.name||kings.map(k=>k.name).join('、');
  const phase=period.phase?atlas.title+(item?' · '+period.phase.name:''):year===770?'东周开端':year>=977?'西周早期':year>=878?'西周中期':'西周晚期';
  const caption=place?.historical?'历史地名':place?(place.king||'地望'):chapter?.tag||(period.phase?'列国形势':'王世');
  const terms=kings.map(k=>k.name+'　'+westRange(k)).join('<br>');
  const compare=item?'<button class="loc" id="locate">'+item.now+'　<em>定位</em></button>'+
    '<button id="pair"><i class="'+(place?'point':'pinKey')+'"></i>'+(place?.city||chapter.place)+'<span></span><i class="modernKey"></i>'+pairedCity().name+'<em>对照位置 ↗</em></button>':'';
  const body=place?[place.info]:chapter?chapter.paragraphs:period.phase?[period.phase.note]:kings.map(k=>atlas.notes[atlas.royals.findIndex(r=>r.id===k.id)]);
  const chips=(chapter&&!place?chapter.ids:[...active.keys()]).map(id=>{
    const p=active.get(id);
    if(!p)return '<button class="past" data-place="'+id+'">'+polityName(id,viableYear(id,year))+' · 旧地</button>';
    return '<button data-place="'+id+'">'+dot(p)+p.name+'</button>';
  }).join('');
  const sourceIds = place?.source?[place.source]:chapter?.sourceIds||chapter?.original?.sourceIds||[];
  const areaSources=(place?.lands||[]).flatMap(a=>a.sources||[]);
  const evidence=atlas.sources.filter(s=>sourceIds.includes(s.id)||areaSources.includes(s.id));

  const citation=place?place.basis:atlas.dataset?(chapter?chapter.how:'君主纪年据《中国朝代时间线》，同年交替者并列。'):chapter?.original&&!atlas.west?(chapter.original.approx?'原时间线将该史事标为约年。':'')+'据《中国朝代时间线》所列文献，点下方链接可对读。':chapter?(chapter.original?'':'地图补入。')+chapter.how:'王世起讫沿用《中国朝代时间线》。本页展示在位期间的概况。';
  const more=place&&!place.source?'':evidence.filter(s=>s.url?.startsWith('https://')).map(s=>link(s.url,s.title)).join('');
  const anchor=place&&(place.historical||atlas.dataset&&!atlas.rulers.some(r=>r.stateId===place.id))?'':place?(['xing','ying','shen','ba','shu','zhongshan'].includes(place.id)?'':'country:'+place.id):chapter?.original?'event:'+chapter.key:'';
  const base='https://chrunge.github.io/Chinese-Dynasty-Timeline/';
  const url=base+(atlas.dataset?atlas.dataset+'.html#v=2&time=bce-axis&dataset='+atlas.dataset+'&year=':'#v=1&year=')+year+(anchor?'&item='+encodeURIComponent(anchor):'');
  const next=nearby(1);
  const successor=volumes[volumes.findIndex(v=>v.volume===atlas.volume)+1];
  const onward=successor&&Math.min(successor.start,year-1);
  const after=successor?'<a class="follow" href="'+successor.volume+'.html#year='+yearParam(onward)+'">接着看'+successor.title+' · '+westYear(onward)+' →</a>':'<button class="follow" data-start="'+atlas.start+'">回到'+atlas.title+'之初 ↺</button>';
  const fief=place&&atlas.west&&fiefAt(place.id);
  const transfer=period.changes.map(c=>'<button class="landLink" data-land="'+c.name+'">'+c.name+'　'+polityName(c.prior,year+1)+' → '+polityName(c.id)+'　↗</button>');
  const detail=fief?'<div class="change"><b>'+fief[0]+' · '+fief[1]+'</b><br>'+fief[2]+'</div>':
    place&&place.lands?.length&&!atlas.west?landList(place.lands,year):
    !place&&transfer.length?'<div class="change"><b>本年图示变化</b><br>'+transfer.join('<br>')+'</div>':'';
  $('story').innerHTML=(place?'<button data-return class="back">← 回到'+(chapter?.title||'本年')+'</button>':'')+
    '<div class="rubric">'+phase+' · '+caption+(!place&&chapter?.date?' · '+chapter.date.label:'')+'</div><h1>'+label+'</h1>'+compare+
    (events.length>1&&!place?'<div class="chips dual">'+yearLinks(events)+'</div>':'')+
    domainSummary()+body.map(t=>'<p>'+t+'</p>').join('')+
    (!place&&chapter?personChips(chapter.people)+(chapter.parallels||[]).map(r=>'<a class="crossRef" href="'+r.url+'">对读'+volumes.find(v=>v.volume===r.volume).title+'卷 · '+safe(r.title)+' →</a>').join(''):'')+
    (place?.events?.length?'<div class="chips">'+place.events.map(e=>'<button data-key="'+e.key+'">'+westYear(e.year)+' · '+e.title+'</button>').join('')+'</div>':'')+
    (!atlas.west&&!atlas.dataset&&!place&&chapter?.original?'<p class="geography">'+chapter.how+'</p>':'')+detail+
    (!place&&chapter?(atlas.routeLinks?.[chapter.key]||[]).map(r=>'<a class="feature" href="'+r.url+'">历史专题 · '+r.title+' →</a>').join(''):'')+
    (!place&&chapter?.key==='e25'?'<a class="feature" href="chengpu.html">展开城濮四幕与山河变迁 →</a>':'')+
    '<div class="kingNote">'+terms+(year===922?'<br>两段纪年在这一年相接。':year===441?'<br>同年相继在位。':year<256&&!atlas.dataset?'<br>周王室已结束，此处列秦君纪年。':'')+'</div>'+
    '<h3>'+(atlas.dataset?(chapter&&!place?'相关政权与势力':'本年政权与区域'):chapter&&!place?'相关列国':'本年列国与区域')+'</h3><div class="chips">'+chips+'</div>'+
    '<details><summary>纪年与地望</summary><p>'+citation+'</p><div class="references">'+more+'</div></details>'+
    '<div class="actions">'+link(url,'中国朝代时间线')+'<button id="copy">复制此页链接</button></div>'+
    (next?'<button class="follow" data-key="'+next.key+'">'+(next.year===year?'同年':westYear(next.year))+'　'+next.title+' →</button>':after);
  $('detailPane').scrollTop=0;
  document.title=label+' · '+westYear(year)+' | 山河纪年';
}

function openEvent(key){select(atlas.events.find(e=>e.key===key))}
$('story').onclick=async e=>{
  const btn=e.target.closest('button');if(!btn)return;stop();
  if(btn.id==='domainDetails')openDomains();
  if(btn.id==='domainOverview')fitDomains();
  if(btn.hasAttribute('data-return')){closeDetail();showYear(period.year,chapter?.key)}
  if(btn.dataset.key)openEvent(btn.dataset.key);
  if(btn.dataset.land)locateLand(btn.dataset.land);
  if(btn.dataset.start)showYear(+btn.dataset.start,null,null,{home:true});
  if(btn.dataset.place){
    const id=btn.dataset.place;
    if(period.active.has(id))select(places.get(id));
    else showYear(viableYear(id,period.year),null,id,{focus:true});
  }
  if(btn.id==='pair')comparePair();
  if(btn.id==='locate'){if(mode==='modern')setMode('compare');focusOn(place||chapter,true)}
  if(btn.id==='copy')copyPage();
};
mountBook();
$('previous').onclick=()=>stepTime(-1);
$('next').onclick=()=>stepTime(1);
$('play').onclick=async()=>{
  if(clock)return stop();
  closeDetail();
  if(mode==='modern')setMode('compare');
  const annual=$('playMode').value==='years';
  if(!stepTarget(1,annual))await goYear(eraStart);
  $('play').setAttribute('aria-label','暂停播放');$('play').title='暂停播放';
  $('play').querySelector('path').setAttribute('d','M6 4h4v16H6zM14 4h4v16h-4z');
  const tick=async()=>{
    const token=clock;
    if(!await stepTime(1,true)||clock!==token)return;
    if(!stepTarget(1,annual))return stop();
    clock=setTimeout(tick,annual?750:3700);
  };
  clock=setTimeout(tick,annual?750:3700);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
for(const el of [map,document.querySelector('header'),$('reader')]){
  el.addEventListener('pointerdown',stop);
  el.addEventListener('keydown',stop);
}
map.addEventListener('wheel',stop);
$('directory').onclick=()=>{
  dialog(directoryLabel+'与史事','<div class="shelf">'+
    '<div><h3>'+directoryLabel+'</h3>'+sections.map(r=>'<button data-start="'+r.start+'">'+r.name+'<small>'+westYear(r.start)+'</small></button>').join('')+
    '</div><div><h3>史事</h3>'+atlas.events.map(e=>'<button data-key="'+e.key+'">'+e.title+'<small>'+westYear(e.year)+'</small></button>').join('')+'</div></div>');
  $('content').querySelector('.shelf').onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    modal.close();if(btn.dataset.key)openEvent(btn.dataset.key);else showYear(+btn.dataset.start,null,null,{home:true});
  };
};
$('sources').onclick=()=>dialog('读图与史源',
  '<h3>时间轴</h3><p>点彩条进入一卷，点刻度选年。滚轮放大后拖动横移，按住 Shift 滚动可查看同一时期的更多政权。点政权条可在地图上突出显示。右下角输入前221或238后按回车跳转。</p>'+
  (atlas.reading?atlas.reading:atlas.west?'<h3>西周 · 约前1046年至前771年</h3><p>点下方朝代切换分卷，点刻度选年。滚轮缩放，拖动平移，方向键逐年查看。西周卷列出18项史事。西周止于前771年，末尾附前770年平王东迁，接入东周。</p>'+
  '<h3>纪年与取舍</h3><p>王世、列国起点与10项史事来自'+link('https://chrunge.github.io/Chinese-Dynasty-Timeline/#v=1&year=1046','中国朝代时间线')+'。前841年以前沿用断代工程一系的约年。前922年同时列出穆王与共王，前841年至前828年为共和行政。伯禽就鲁、营洛、熊绎封楚、昭王南征、齐都临淄等为地图补入的节点。邢、应以成康之际为起点，南申取宣王时，均示意时期。崤函、汾水下游和西垂等色块按阶段表示经营方向。</p>'+
  '<p>封国出现时间随原轨道起点。吴、越是区域参照。唐与晋在图上按早期世系和晋靖侯纪年分段。图上保留西周旧郑地，东周后续迁徙另述。</p>':
  '<h3>'+atlas.title+' · 前'+atlas.start+'年至前'+atlas.last+'年</h3><p>点分期可展开本卷滑块，选中后用方向键逐年查看。本卷共'+atlas.events.length+'项史事。「版图变迁」可查主要都邑迁移和地区易手。</p>'+
  '<h3>怎样读版图</h3><p>按当年变化后的格局着色，点击“旧地”可回看此前的国都。色块只画较有把握的活动区，留白处也可能有人居住或受诸侯控制。大致分期的年份包括郑人东迁、晋据汾水上游、齐在莒地和燕在辽东的发展。</p>'+
  '<p>君主与史事沿用《中国朝代时间线》。春秋参照《春秋》《左传》，战国参照《史记·六国年表》及各国世家。晋从前453年起与三家并列，前376年后不再单绘。前256年周王室结束，此后以秦君纪年作参照，卫君在秦统一后仍存。</p>')+
  (atlas.domains?domainGuide():'')+
  '<h3>地理图例</h3><p>方框为都邑，虚线圆圈为区域，菱形标史事。'+(atlas.west?'赭色虚线连接王室中心与史事地点。':'')+'色块示意活动中心。'+(layers.modernBase?'默认以现代岸线与水系参照方位。图层中的先秦推绘可单独开启。':'海岸带、河流、湖泽共用春秋版的古地理推绘，只作方位参照，未随黄河历次改道逐年调整。')+'现代区划、海岸及地形据 DataV、Natural Earth 和 AWS Terrain Tiles / Mapzen 整理。</p>'+
  '<p>'+(atlas.dataset?'':link('https://zh.wikisource.org/zh-hans/史記/卷004','《史记·周本纪》')+'　'+link('https://zh.wikisource.org/zh-hans/史記/卷014','《史记·十二诸侯年表》'))+'　'+link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md','地形数据署名')+'</p>'+
  '<small>GMTED2010 and SRTM courtesy of the U.S. Geological Survey. ETOPO1 courtesy of NOAA.</small>');
$('expand').onclick=()=>{
  const open=main.classList.toggle('expanded');
  $('expand').textContent=open?'收起 ↓':'展开 ↑';
  $('expand').setAttribute('aria-expanded',open);
};
readWest();
