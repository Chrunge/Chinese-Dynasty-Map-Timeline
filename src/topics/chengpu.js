const source='https://zh.wikisource.org/wiki/春秋左氏傳/僖公#僖公二十八年';
const timeline='https://chrunge.github.io/Chinese-Dynasty-Timeline/#v=1&year=632';
const main=document.querySelector('main');
const link=(url,name)=>'<a href="'+url+'" target="_blank" rel="noopener">'+name+' ↗</a>';
const dot=p=>'<i class="dot" style="--tone:'+p.color+'"></i>';
function openScene(item,save=true){
  store.commit('scene',{scene:item,targetCity:null,place:null});
  modal.close();expand(false);
  const [id,title,xy,zoom,question,first,second,refs]=item;
  const {w,h}=reading.view.frame;
  reading.view.set(...project(xy),zoom*Math.min(w/1030,h/705,1.6));
  Object.assign(layers,{wetlands:true,coasts:true,streams:true,modernWater:true});
  if(id==='jin')Object.assign(layers,{areas:true,cities:true,nations:true,land:true,sites:true});
  setMode('compare');
  const next=landscape.scenes[(landscape.scenes.indexOf(item)+1)%landscape.scenes.length];
  $('landscapes').classList.add('active');
  $('story').innerHTML='<button class="back">← 回到'+reading.chapter.title+'</button>'+
    '<div class="rubric">山河变迁 · '+String(landscape.scenes.indexOf(item)+1).padStart(2,'0')+'</div>'+
    '<h1>'+title+'</h1><p class="caption">'+question+'</p><p>'+first+'</p><p>'+second+'</p>'+
    '<div class="chips"><button data-recenter>回到本图</button><button data-next>下一处　'+next[1]+' →</button></div>'+
    '<h3>读图依据</h3><div class="references">'+refs.map(key=>{
      const [name,url]=landscape.sources[key];return link(url,name);
    }).join('')+'</div><p class="caption">'+
      (['estuary','tai','yellow','pearl'].includes(id)?'金色斜纹表示古今岸线间的变化范围，包括河口和潮滩。古岸带据区域地貌推绘。':
        id==='jin'?'图中复原的是前632年的地域关系，色块边缘取概略范围。':'水域依据文献中的地名次序和区域地形推绘。点上方三种模式可以在原位置切换。')+'</p>';
  $('story').querySelector('[data-next]').onclick=()=>openScene(next);
  $('story').querySelector('[data-recenter]').onclick=()=>openScene(item,false);
  for(const btn of $('steps').children)btn.removeAttribute('aria-current');
  $('reader').scrollTop=0;
  document.title=title+' · 山河变迁 | 山河纪年';
  const hash='#chapter='+reading.chapter.key+'&scene='+id;
  if(save&&location.hash!==hash)history.pushState(null,'',hash);
}
$('landscapes').onclick=()=>{
  dialog('山河变迁','<div id="routes">'+landscape.scenes.map((item,i)=>
    '<button data-scene="'+i+'"><b>'+item[1]+'</b><small>'+item[4]+'</small></button>'
  ).join('')+'</div>');
  $('routes').onclick=e=>{
    const btn=e.target.closest('button');
    if(btn)openScene(landscape.scenes[btn.dataset.scene]);
  };
};
function renderStory(){
  reading.scene=null;$('landscapes').classList.remove('active');
  const item=reading.place||reading.chapter;
  const title=reading.place?(reading.place.name===reading.place.city?reading.place.name+'国':reading.place.name+' · '+reading.place.city):reading.chapter.title;
  const rubric=reading.place?(reading.place.kind==='region'?'区域':'都邑')+' · '+reading.place.king:reading.chapter.date;
  const related=reading.place?'':'<h3>相关列国</h3><div class="chips">'+reading.chapter.ids.map(id=>{
    const p=places.get(id);
    return '<button data-place="'+id+'">'+dot(p)+p.name+'</button>';
  }).join('')+'</div>';
  const tail=reading.place?(reading.place.timelineId?'&item=country%3A'+reading.place.timelineId:''):
    reading.chapter.key==='chengpu'?'&item=event%3Ae25':'';
  $('story').innerHTML=(reading.place?'<button class="back">← 回到'+reading.chapter.title+'</button>':'')+
    '<div class="rubric">'+rubric+'</div><h1>'+title+'</h1>'+
    '<button class="loc"><svg viewBox="0 0 24 24"><path d="M12 22C10 19 4 14 4 9a8 8 0 0 1 16 0c0 5-6 10-8 13Z"/><circle cx="12" cy="9" r="2.6"/></svg>'+item.now+' <em>定位</em></button>'+
    '<button id="pair" title="对照古地和附近的现代城市"><i class="'+(reading.place?'point':'pinKey')+'"></i>'+ (reading.place?reading.place.city:reading.chapter.place)+'<span></span><i class="modernKey"></i>'+pairedCity().name+'<em>对照位置 ↗</em></button>'+
    (reading.place?'<p>'+reading.place.info+'</p>':reading.chapter.paragraphs.map(s=>'<p>'+s+'</p>').join('')+
      '<blockquote>'+reading.chapter.quote+link(source,'《春秋》僖公二十八年')+'</blockquote>')+
    related+'<details><summary>地望说明</summary><p>'+item.how+'</p>'+(reading.place?'<p>参见'+reading.place.basis+'</p>':'')+'</details>'+
    '<div class="actions">'+link(timeline+tail,'中国朝代时间线')+'<a href="journeys.html#catalog">历史专题</a><button id="copy">复制此页链接</button></div>';
  $('reader').scrollTop=0;
  document.title=title+' · 前632年 | 山河纪年';
  for(const [i,b] of Array.from($('steps').children).entries()){
    if(reading.chapter===reading.book.events[i])b.setAttribute('aria-current','step');
    else b.removeAttribute('aria-current');
  }
}
for(const [i,e] of reading.book.events.entries()){
  const btn=document.createElement('button');
  btn.className='chapter';
  btn.innerHTML='<i>0'+(i+1)+'</i><div><span>'+e.date+'</span><b>'+e.short+'</b></div>';
  btn.onclick=()=>select(e);
  $('steps').append(btn);
}
function select(item){
  reading.targetCity=null;
  if(reading.mode==='modern')reading.mode='compare';
  store.commit('selection',item.key?{chapter:item,place:null}:{place:item},{item});
}
store.on('selection',(_,{item})=>{
  if(reading.place&&!layers.nations&&!layers.cities)layers.nations=true;
  if(!reading.place)layers.sites=true;
  modal.close();
  expand(false);
  focusOn(item);
  renderStory();
  refresh();
  const hash='#chapter='+reading.chapter.key+(reading.place?'&place='+reading.place.id:'');
  if(location.hash!==hash)history.pushState(null,'',hash);
});
function readHash(){
  reading.targetCity=null;
  const params=new URLSearchParams(location.hash.slice(1));
  reading.chapter=reading.book.events.find(e=>e.key===params.get('chapter'))||reading.book.events[1];
  const route=landscape.scenes.find(item=>item[0]===params.get('scene'));
  if(route){openScene(route,false);return}
  reading.place=places.get(params.get('place'))||null;
  if(reading.place||reading.chapter!==reading.book.events[1])focusOn(reading.place||reading.chapter);
  else reading.view.home();
  renderStory();refresh();
}
function expand(open){
  main.classList.toggle('expanded',open);
  $('expand').setAttribute('aria-expanded',open);
  $('expand').textContent=open?'收起 ↓':'展开 ↑';
  $('expand').setAttribute('aria-label',open?'收起阅读':'展开阅读');
}
$('expand').onclick=()=>expand(!main.classList.contains('expanded'));
$('story').onclick=async e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.dataset.place)select(places.get(btn.dataset.place));
  if(btn.classList.contains('back'))select(reading.chapter);
  if(btn.id==='pair')comparePair();
  if(btn.classList.contains('loc')){if(reading.mode==='modern')setMode('compare');reading.targetCity=null;expand(false);focusOn(reading.place||reading.chapter,true)}
  if(btn.id==='copy'){
    try{
      await navigator.clipboard.writeText(location.href);
      $('status').textContent=location.protocol==='file:'?'已复制本机链接，仅本机可打开':'已复制链接';
      setTimeout(()=>$('status').textContent='',2500);
    }catch{window.prompt('复制此页链接',location.href)}
  }
};
$('sources').onclick=()=>dialog('读图与史源',
  '<h3>前632年 · 鲁僖公二十八年</h3>'+
  '<p>从三月晋入曹到冬天诸侯会于温，点下方四幕切换史事。点国名读列国小传，点“定位”放大当地。拖动平移，滚轮或双指缩放，按 Home 回到初始视野。</p>'+
  '<p>色块表示诸侯活动较集中的区域，边缘不代表国界。方框标都邑，虚线圆圈标区域，朱色菱形标史事。位置取大致地望，地点有异说时可展开“地望说明”。</p>'+
  '<p>点“山河变迁”查看八处古今对照。青色实线标古水道，蓝色虚线标现代水系，绿色短纹表示湖沼湿地。金色斜纹为古岸与今岸之间的变化范围。</p>'+
  '<h3>史事</h3><p>'+link(source,'《春秋》《左传》僖公二十八年')+'<br>四幕引文均取自经文。围宋见僖公二十七年，重耳许诺退避三舍见僖公二十三年。</p>'+
  '<p>'+link('https://zh.wikisource.org/wiki/史記/卷039','《史记·晋世家》')+'　'+link(timeline,'中国朝代时间线')+'</p>'+
  '<h3>地名参考</h3><p>'+link('https://zh.wikipedia.org/zh-cn/城濮之战','城濮之战')+'　'+link('https://zh.wikipedia.org/zh-cn/践土之盟','践土之盟')+'</p>'+
  '<h3>古今对照</h3><p>蓝点标现代城市，方框标古都邑。点击“对照位置”可同时查看古地和附近的现代城市，两者未必同址。“全国视野”包含南海诸岛所在海域，小圆点标出南海部分岛礁的大致位置。放大后显示更多城市。</p>'+
  '<p>现代区划与城市位置据 '+link('https://datav.aliyun.com/portal/school/atlas/area_selector','阿里云 DataV 地理小工具')+' 的公开数据整理，海岸及主要湖泊取自 '+link('https://www.naturalearthdata.com/','Natural Earth')+'。图上界线与点位供历史阅读参考。</p>'+
  '<h3>古地理复原</h3><p>古岸带重点覆盖渤海西南岸、江淮沿岸、杭州湾南岸及珠江口部分低地，其余海岸沿用现代底图。河水即黄河，江水即长江。黄河下游选取经大陆泽附近北流的一种解释。古岸线、湖泽范围和河道是约前600年的示意。黄河至潼关、长江至宜昌的上游段沿现代山谷示意。现代河流以 Natural Earth 为底，补绘下游及入海水道。</p>'+
  '<h3>地形数据</h3><p>晕渲由 '+link('https://registry.opendata.aws/terrain-tiles/','AWS Terrain Tiles / Mapzen')+' 高程数据计算。'+link('https://github.com/tilezen/joerd/blob/master/docs/attribution.md','数据署名')+'</p>'+
  '<small>Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data courtesy of the U.S. National Oceanic and Atmospheric Administration.</small>');
readerHost.mount({select,read:readHash});
