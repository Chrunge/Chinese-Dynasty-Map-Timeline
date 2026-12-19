const main=document.querySelector('main');
const dot=p=>'<i class="dot" style="--tone:'+(layers.fiefs?relations[fiefAt(p.id)[0]]:p.color)+'"></i>';
const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+' ↗</a>';
const polityName=(id,year=reading.period.year)=>reading.book.variants.find(v=>v.state===id&&v.start>=year&&v.end<=year)?.name||originById.get(id)?.name||id;
function viableYear(id,year){
  const s=reading.book.states.find(p=>p.id===id);
  const initial=Math.min(reading.book.start,s.start);
  const y=Math.max(reading.book.last,(s.fall??reading.book.last-1)+1,Math.min(initial,year));
  const gap=s.interruptions?.find(g=>g.start>=y&&g.end<=y);
  return gap?gap.start+1:y;
}
function nearby(direction){
  const i=reading.book.events.indexOf(reading.chapter);
  if(i>=0)return reading.book.events[i+direction];
  return direction>0?reading.book.events.find(e=>e.year<reading.period.year):reading.book.events.findLast(e=>e.year>reading.period.year);
}
function yearLinks(items){
  return items.map(e=>'<button data-key="'+e.key+'"'+(e===reading.chapter&&!reading.place?' aria-current="true"':'')+'>'+e.title+'</button>').join('');
}
function renderWest(){
  const {year,kings,events,active}=reading.period;
  const item=reading.place||reading.chapter;
  const label=reading.place?.historical?reading.place.name:reading.place?reading.place.name+(reading.place.name===reading.place.city?'地':' · '+reading.place.city):reading.chapter?.title||reading.period.phase?.name||kings.map(k=>k.name).join('、');
  const phase=reading.period.phase?reading.book.title+(item?' · '+reading.period.phase.name:''):year===770?'东周开端':year>=977?'西周早期':year>=878?'西周中期':'西周晚期';
  const caption=reading.place?.historical?'历史地名':reading.place?(reading.place.king||'地望'):reading.chapter?.tag||(reading.period.phase?'列国形势':'王世');
  const terms=kings.map(k=>k.name+'　'+westRange(k)).join('<br>');
  const compare=item?'<button class="loc" id="locate">'+item.now+'　<em>定位</em></button>'+
    '<button id="pair"><i class="'+(reading.place?'point':'pinKey')+'"></i>'+(reading.place?.city||reading.chapter.place)+'<span></span><i class="modernKey"></i>'+pairedCity().name+'<em>对照位置 ↗</em></button>':'';
  const body=reading.place?[reading.place.info]:reading.chapter?reading.chapter.paragraphs:reading.period.phase?[reading.period.phase.note]:kings.map(k=>reading.book.notes[reading.book.royals.findIndex(r=>r.id===k.id)]);
  const chips=(reading.chapter&&!reading.place?reading.chapter.ids:[...active.keys()]).map(id=>{
    const p=active.get(id);
    if(!p)return '<button class="past" data-place="'+id+'">'+polityName(id,viableYear(id,year))+' · 旧地</button>';
    return '<button data-place="'+id+'">'+dot(p)+p.name+'</button>';
  }).join('');
  const sourceIds = reading.place?.source?[reading.place.source]:reading.chapter?.sourceIds||reading.chapter?.original?.sourceIds||[];
  const areaSources=(reading.place?.lands||[]).flatMap(a=>a.sources||[]);
  const evidence=reading.book.sources.filter(s=>sourceIds.includes(s.id)||areaSources.includes(s.id));

  const citation=reading.place?reading.place.basis:reading.book.dataset?(reading.chapter?reading.chapter.how:'君主纪年据《中国朝代时间线》，同年交替者并列。'):reading.chapter?.original&&!reading.book.west?(reading.chapter.original.approx?'原时间线将该史事标为约年。':'')+'据《中国朝代时间线》所列文献，点下方链接可对读。':reading.chapter?(reading.chapter.original?'':'地图补入。')+reading.chapter.how:'王世起讫沿用《中国朝代时间线》。本页展示在位期间的概况。';
  const more=reading.place&&!reading.place.source?'':evidence.filter(s=>s.url?.startsWith('https://')).map(s=>link(s.url,s.title)).join('');
  const matched=reading.place&&reading.book.rulers.find(r=>r.stateId===reading.place.id);
  const country=matched?.timelineId||reading.place?.id;
  const anchor=reading.place
    ?reading.place.historical||reading.book.dataset&&!matched||['xing','ying','shen','ba','shu','zhongshan'].includes(country)?'':'country:'+country
    :reading.chapter?.original?'event:'+reading.chapter.key:'';
  const base='https://chrunge.github.io/Chinese-Dynasty-Timeline/';
  const url=base+(reading.book.dataset?reading.book.dataset+'.html#v=2&time=bce-axis&dataset='+reading.book.dataset+'&year=':'#v=1&year=')+year+(anchor?'&item='+encodeURIComponent(anchor):'');
  const next=nearby(1);
  const successor=volumes[volumes.findIndex(v=>v.volume===reading.book.volume)+1];
  const onward=successor&&Math.min(successor.start,year-1);
  const after=successor?'<a class="follow" href="'+successor.volume+'.html#year='+yearParam(onward)+'">接着看'+successor.title+' · '+westYear(onward)+' →</a>':'<button class="follow" data-start="'+reading.book.start+'">回到'+reading.book.title+'之初 ↺</button>';
  const fief=reading.place&&reading.book.west&&fiefAt(reading.place.id);
  const transfer=reading.period.changes.map(c=>'<button class="landLink" data-land="'+c.name+'">'+c.name+'　'+polityName(c.prior,year+1)+' → '+polityName(c.id)+'　↗</button>');
  const detail=fief?'<div class="change"><b>'+fief[0]+' · '+fief[1]+'</b><br>'+fief[2]+'</div>':
    reading.place&&reading.place.lands?.length&&!reading.book.west?landList(reading.place.lands,year):
    !reading.place&&transfer.length?'<div class="change"><b>本年图示变化</b><br>'+transfer.join('<br>')+'</div>':'';
  $('story').innerHTML=(reading.place?'<button data-return class="back">← 回到'+(reading.chapter?.title||'本年')+'</button>':'')+
    '<div class="rubric">'+phase+' · '+caption+(!reading.place&&reading.chapter?.date?' · '+reading.chapter.date.label:'')+'</div><h1>'+label+'</h1>'+compare+
    (events.length>1&&!reading.place?'<div class="chips dual">'+yearLinks(events)+'</div>':'')+
    domainSummary()+body.map(t=>'<p>'+t+'</p>').join('')+
    (!reading.place&&reading.chapter?personChips(reading.chapter.people)+(reading.chapter.parallels||[]).map(r=>'<a class="crossRef" href="'+r.url+'">对读'+volumes.find(v=>v.volume===r.volume).title+'卷 · '+safe(r.title)+' →</a>').join(''):'')+
    (reading.place?.events?.length?'<div class="chips">'+reading.place.events.map(e=>'<button data-key="'+e.key+'">'+westYear(e.year)+' · '+e.title+'</button>').join('')+'</div>':'')+
    (!reading.book.west&&!reading.book.dataset&&!reading.place&&reading.chapter?.original?'<p class="geography">'+reading.chapter.how+'</p>':'')+detail+
    (!reading.place&&reading.chapter?(reading.book.routeLinks?.[reading.chapter.key]||[]).map(r=>'<a class="feature" href="'+r.url+'">历史专题 · '+r.title+' →</a>').join(''):'')+
    (!reading.place&&reading.chapter?.key==='e25'?'<a class="feature" href="chengpu.html">展开城濮四幕与山河变迁 →</a>':'')+
    '<div class="kingNote">'+terms+(year===922?'<br>两段纪年在这一年相接。':year===441?'<br>同年相继在位。':year<256&&!reading.book.dataset?'<br>周王室已结束，此处列秦君纪年。':'')+'</div>'+
    '<h3>'+(reading.book.dataset?(reading.chapter&&!reading.place?'相关政权与势力':'本年政权与区域'):reading.chapter&&!reading.place?'相关列国':'本年列国与区域')+'</h3><div class="chips">'+chips+'</div>'+
    '<details><summary>纪年与地望</summary><p>'+citation+'</p><div class="references">'+more+'</div></details>'+
    '<div class="actions">'+link(url,'中国朝代时间线')+'<button id="copy">复制此页链接</button></div>'+
    (next?'<button class="follow" data-key="'+next.key+'">'+(next.year===year?'同年':westYear(next.year))+'　'+next.title+' →</button>':after);
  $('detailPane').scrollTop=0;
  document.title=label+' · '+westYear(year)+' | 山河纪年';
}

function openEvent(key){select(reading.book.events.find(e=>e.key===key))}
$('story').onclick=async e=>{
  const btn=e.target.closest('button');if(!btn)return;stop();
  if(btn.id==='domainDetails')openDomains();
  if(btn.id==='domainOverview')fitDomains();
  if(btn.hasAttribute('data-return')){closeDetail();showYear(reading.period.year,reading.chapter?.key)}
  if(btn.dataset.key)openEvent(btn.dataset.key);
  if(btn.dataset.land)locateLand(btn.dataset.land);
  if(btn.dataset.start)showYear(+btn.dataset.start,null,null,{home:true});
  if(btn.dataset.place){
    const id=btn.dataset.place;
    if(reading.period.active.has(id))select(places.get(id));
    else showYear(viableYear(id,reading.period.year),null,id,{focus:true});
  }
  if(btn.id==='pair')comparePair();
  if(btn.id==='locate'){if(reading.mode==='modern')setMode('compare');focusOn(reading.place||reading.chapter,true)}
  if(btn.id==='copy')copyPage();
};
$('directory').onclick=()=>{
  dialog(directoryLabel+'与史事','<div class="shelf">'+
    '<div><h3>'+directoryLabel+'</h3>'+sections.map(r=>'<button data-start="'+r.start+'">'+r.name+'<small>'+westYear(r.start)+'</small></button>').join('')+
    '</div><div><h3>史事</h3>'+reading.book.events.map(e=>'<button data-key="'+e.key+'">'+e.title+'<small>'+westYear(e.year)+'</small></button>').join('')+'</div></div>');
  $('content').querySelector('.shelf').onclick=e=>{
    const btn=e.target.closest('button');if(!btn)return;
    modal.close();if(btn.dataset.key)openEvent(btn.dataset.key);else showYear(+btn.dataset.start,null,null,{home:true});
  };
};
$('sources').onclick=()=>dialog('读图与史源',
  '<h3>时间轴</h3><p>点彩条进入一卷，点刻度选年。滚轮放大后拖动横移，按住 Shift 滚动可查看同一时期的更多政权。点政权条可在地图上突出显示。右下角输入前221或238后按回车跳转。</p>'+
  (reading.book.reading?reading.book.reading:reading.book.west?'<h3>西周 · 约前1046年至前771年</h3><p>点下方朝代切换分卷，点刻度选年。滚轮缩放，拖动平移，方向键逐年查看。西周卷列出18项史事。西周止于前771年，末尾附前770年平王东迁，接入东周。</p>'+
  '<h3>纪年与取舍</h3><p>王世、列国起点与10项史事来自'+link('https://chrunge.github.io/Chinese-Dynasty-Timeline/#v=1&year=1046','中国朝代时间线')+'。前841年以前沿用断代工程一系的约年。前922年同时列出穆王与共王，前841年至前828年为共和行政。伯禽就鲁、营洛、熊绎封楚、昭王南征、齐都临淄等为地图补入的节点。邢、应以成康之际为起点，南申取宣王时，均示意时期。崤函、汾水下游和西垂等色块按阶段表示经营方向。</p>'+
  '<p>封国出现时间随原轨道起点。吴、越是区域参照。唐与晋在图上按早期世系和晋靖侯纪年分段。图上保留西周旧郑地，东周后续迁徙另述。</p>':
  '<h3>'+reading.book.title+' · 前'+reading.book.start+'年至前'+reading.book.last+'年</h3><p>点分期可展开本卷滑块，选中后用方向键逐年查看。本卷共'+reading.book.events.length+'项史事。「版图变迁」可查主要都邑迁移和地区易手。</p>'+
  '<h3>怎样读版图</h3><p>按当年变化后的格局着色，点击“旧地”可回看此前的国都。色块只画较有把握的活动区，留白处也可能有人居住或受诸侯控制。大致分期的年份包括郑人东迁、晋据汾水上游、齐在莒地和燕在辽东的发展。</p>'+
  '<p>君主与史事沿用《中国朝代时间线》。春秋参照《春秋》《左传》，战国参照《史记·六国年表》及各国世家。晋从前453年起与三家并列，前376年后不再单绘。前256年周王室结束，此后以秦君纪年作参照，卫君在秦统一后仍存。</p>')+
  (reading.book.domains?domainGuide():'')+
  '<h3>地理图例</h3><p>方框为都邑，虚线圆圈为区域，菱形标史事。'+(reading.book.west?'赭色虚线连接王室中心与史事地点。':'')+'色块示意活动中心。'+(layers.modernBase?'默认以现代岸线与水系参照方位。图层中的先秦推绘可单独开启。':'海岸带、河流、湖泽共用春秋版的古地理推绘，只作方位参照，未随黄河历次改道逐年调整。')+'现代区划、海岸及地形据 DataV、Natural Earth 和 AWS Terrain Tiles / Mapzen 整理。</p>'+
  '<p>'+(reading.book.dataset?'':link('https://zh.wikisource.org/zh-hans/史記/卷004','《史记·周本纪》')+'　'+link('https://zh.wikisource.org/zh-hans/史記/卷014','《史记·十二诸侯年表》'))+'　'+link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md','地形数据署名')+'</p>'+
  '<small>GMTED2010 and SRTM courtesy of the U.S. Geological Survey. ETOPO1 courtesy of NOAA.</small>');
$('expand').onclick=()=>{
  const open=main.classList.toggle('expanded');
  $('expand').textContent=open?'收起 ↓':'展开 ↑';
  $('expand').setAttribute('aria-expanded',open);
};
