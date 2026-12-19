const routes=reading.book.topics, sites=reading.book.sites;
const originals=new Map(places), palette=['#9d4029','#236467','#83529b'];
const num=n=>String(n).padStart(2,'0');
const when=s=>s.date||(s.approx?'约':'')+yearLabel(s.year)+'年';
const currentSite=()=>sites[reading.route.steps[reading.index].site];
const nameAt=i=>sites[reading.route.steps[i].site].name;
let overview=true,requestVersion=0;
const stops=new Map(),mutedTracks=new Set();
$('labels').insertAdjacentHTML('beforebegin','<svg id="links" aria-hidden="true"></svg><div id="routePins"></div><div id="lineKey"></div>');
setupCatalog();
function select(p){
  pause();
  dialog(p.name+' · '+p.city,'<p>'+p.info+'</p><p>'+p.basis+'</p><a href="'+reading.route.steps[reading.index].volume+'.html#year='+yearParam(reading.route.steps[reading.index].year)+'&place='+p.id+'">在当年地图查看 ↗</a>');
}
function marks(){
  stops.clear();mutedTracks.clear();
  $('routePins').replaceChildren();
  reading.route.steps.forEach(({site},i)=>{
    if(!stops.has(site)){
      const el=document.createElement('button');
      el.innerHTML='<i></i><b>'+sites[site].name+'</b>';
      const entries=[];
      el.onclick=()=>go(reading.route.id,entries[(entries.indexOf(reading.index)+1)%entries.length]);
      stops.set(site,{el,entries,point:project(sites[site].xy)});
      $('routePins').append(el);
    }
    stops.get(site).entries.push(i);
  });
  for(const [key,{entries,el}] of stops){
    el.title=sites[key].name+' · 第'+entries.map(i=>i+1).join('、')+'站'+(entries.length>1?' · 再点切换':'');
    el.setAttribute('aria-label',el.title);
  }
  const movement=reading.route.paths.filter(p=>p.type!=='association');
  const tracks=reading.route.tracks.map((t,k)=>movement.some(p=>p.track===k)?
    '<button class="trackToggle" data-track="'+k+'" aria-pressed="true"><i style="background:'+palette[k%palette.length]+'"></i>'+t+'</button>':'');
  $('lineKey').innerHTML=tracks.join('')+'<span>'+(movement.length?'点线索可显隐':'数字为阅读顺序')+'</span>';
  $('lineKey').onclick=e=>{
    const button=e.target.closest('[data-track]');
    if(!button)return;
    const k=Number(button.dataset.track);
    if(mutedTracks.has(k))mutedTracks.delete(k);else mutedTracks.add(k);
    button.setAttribute('aria-pressed',String(!mutedTracks.has(k)));redraw();
  };
  $('track').innerHTML=reading.route.steps.map((s,i)=>'<button data-step="'+i+'" title="'+when(s)+' · '+s.heading+'"><i>'+num(i+1)+'</i><b>'+nameAt(i)+'</b></button>').join('');
}
function fitRoute(){
  if(!reading.route)return;
  const pts=[...stops.values()].map(s=>s.point);
  const bounds=i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))];
  const [x,X]=bounds(0),[y,Y]=bounds(1),{w,h}=reading.view.frame;
  const z=Math.min((w-Math.min(210,w*.28))/(X-x),(h-Math.min(245,h*.5))/(Y-y),1.55);
  reading.view.set((x+X)/2,(y+Y)/2+7/z,z);
  overview=true;redraw();
}
function layoutStops({w,h,left,top,z},fits,occupy){
  const hidden=!layers.sites;
  for(const id of ['routePins','links','lineKey'])$(id).style.display=hidden?'none':'';
  if(hidden)return;
  const bottom=$('legend').offsetHeight+23;
  $('lineKey').style.bottom=bottom+'px';
  occupy(0,h-bottom-35,$('lineKey').offsetWidth+25,bottom+35);
  for(const m of stops.values()){
    m.x=m.point[0]*z+left;m.y=m.point[1]*z+top;
  }
  // Curvature only separates journeys between the same two sites.
  $('links').innerHTML=reading.route.paths.map(({from,to,track:k,type,certainty,via})=>{
    if(type==='association'||mutedTracks.has(k))return '';
    const a=stops.get(reading.route.steps[from-1].site),b=stops.get(reading.route.steps[to-1].site);
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    const s=Math.min(.24,95/d);
    const mid=[(a.x+b.x)/2-dy*s,(a.y+b.y)/2+dx*s];
    let path='M'+a.x+','+a.y+' Q'+mid+' '+b.x+','+b.y;
    const active=to===reading.index+1,past=to<=reading.index+1;
    let arrow='translate('+((a.x+b.x+2*mid[0])/4)+' '+((a.y+b.y+2*mid[1])/4)+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')';
    if(via){
      const pts=[[a.x,a.y],...via.map(([,x,y])=>{
        const [u,v]=project([x,y]);return [u*z+left,v*z+top];
      }),[b.x,b.y]];
      path='M'+pts.join(' L');
      let longest=0;
      for(let i=1;i<pts.length;i++){
        const [x,y]=pts[i-1],[u,v]=pts[i],len=Math.hypot(u-x,v-y);
        if(len<=longest)continue;
        longest=len;
        arrow='translate('+((x+u)/2)+' '+((y+v)/2)+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')';
      }
    }
    return '<g opacity="'+(active?1:past ? .87 : .58)+'"><path d="'+path+'" stroke="#fff9ea" stroke-width="5"/><path d="'+path+'" stroke="'+palette[k%palette.length]+'" stroke-width="'+(active?3.5:2.4)+'" stroke-dasharray="'+(certainty==='documented'?'none':type==='military'?'11 4 2 4':'7 4')+'"/>'+
      (d>62?'<path d="M-7,-5 6,0 -7,5 -4,0Z" fill="'+palette[k%palette.length]+'" transform="'+arrow+'"/>':'')+'</g>';
  }).join('');
  function siteLabel(key,el,x,y,r){
    const size=sites[key].name.length*15+16,gap=r+5,label=el.lastChild;
    const options=[[-size/2,-gap-25],[gap,-12],[-gap-size,-12],[-size/2,gap],[gap,gap],[-size-gap,gap],[gap,-gap-25],[-size-gap,-gap-25]];
    const pos=options.find(([dx,dy])=>fits(x+dx,y+dy,size,25));
    label.hidden=!pos;
    if(pos){
      label.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
      occupy(x+pos[0],y+pos[1],size,25);
    }
  }
  const rows=[...stops].sort((a,b)=>Number(b[1].entries.includes(reading.index))-Number(a[1].entries.includes(reading.index)));
  const visible=[];
  const leaders=[];
  for(const [key,m] of rows){
    const {el,entries}=m,here=entries.includes(reading.index),r=here?18:13;
    el.classList.toggle('active',here);
    el.setAttribute('aria-current',String(here));
    let {x,y}=m;
    el.hidden=x<0||y<0||x>w||y>h;
    if(el.hidden)continue;
    if(!here&&!fits(x-r,y-r,2*r,2*r)){
      const offsets=[[28,0],[-28,0],[0,-30],[0,30],[26,-26],[-26,-26],[26,26],[-26,26],[45,0],[-45,0]];
      const off=offsets.find(([dx,dy])=>fits(x+dx-r,y+dy-r,2*r,2*r));
      if(!off||z<.075){el.hidden=true;continue}
      x+=off[0];y+=off[1];
      leaders.push('<path d="M'+m.x+','+m.y+' L'+x+','+y+'" stroke="#87522e" stroke-width="1.2"/><circle cx="'+m.x+'" cy="'+m.y+'" r="2" fill="#87522e"/>');
    }
    const step=here?reading.index:entries.findLast(i=>i<reading.index)??entries[0];
    el.className=here?'active':step<reading.index?'passed':'';
    el.firstChild.textContent=step+1;
    el.style.left=x+'px';el.style.top=y+'px';
    occupy(x-r,y-r,r*2,r*2);
    if(here)siteLabel(key,el,x,y,r);
    else visible.push([key,el,x,y,r]);
  }
  $('links').insertAdjacentHTML('beforeend',leaders.join(''));
  for(const args of visible)siteLabel(...args);
}
function pLabel(p){
  if(p.type==='association')return '史事关联，未绘行程';
  return (p.type==='military'?'军事行动':'人物行程')+' · '+(p.certainty==='documented'?'有据':'方向推定');
}
function renderStep(){
  const s=reading.route.steps[reading.index],p=currentSite();
  const repeats=stops.get(s.site).entries;
  const other=repeats.length>1?'<div class="revisits">同一地点'+repeats.map(i=>'<button data-step="'+i+'" aria-current="'+(reading.index===i)+'">第'+(i+1)+'站</button>').join('')+'</div>':'';
  const yearLink=s.volume+'.html#year='+yearParam(s.year)+(s.event?'&event='+s.event:'');
  $('date').querySelector('strong').textContent=s.date||when(s);
  $('date').querySelector('span').textContent=reading.book.periods[s.volume].title+' · '+s.actor;
  const next=reading.route.steps[reading.index+1];
  const further=(reading.route.related||[]).map(id=>'<a class="crossRef" href="#route='+id+'&step=1">对读 · '+safe(routes.find(t=>t.id===id).title)+' →</a>').join('');
  const paths=reading.route.paths.filter(p=>p.to===reading.index+1);
  const basis='<details class="basisNote"><summary>时间、地望与路线依据</summary>'+
    [s.evidence.time,s.evidence.place,...(s.people?.length||s.evidence.presence==='文献记载'?[s.evidence.presence==='文献记载'?s.actor+'到场 · 文献记载':'人物到场 · '+s.evidence.presence]:[])].map(safe).join('　')+
    paths.map(p=>'<div>'+nameAt(p.from-1)+' · '+pLabel(p)+(p.via?' · 经'+p.via.map(v=>safe(v[0])).join('、'):'')+'　'+p.sources.map(source).join('、')+'</div>').join('')+'</details>';
  $('story').innerHTML='<div class="rubric">'+reading.route.title+'　'+num(reading.index+1)+' / '+num(reading.route.steps.length)+'</div>'+
    '<h1>'+s.heading+'</h1><button id="atPlace">'+p.name+' · '+p.now+'　↗</button>'+
    '<p>'+s.story+'</p>'+other+
    (reading.route.id==='chonger'&&reading.index===reading.route.steps.length-1?'<a href="chengpu.html">接着读 · 城濮之战四幕 →</a>':'')+'<div class="routeNote">'+reading.route.intro+'</div>'+
    '<div class="sourceLine"><span class="basis">'+s.kind+'</span>'+source(s.source)+'</div>'+basis+personChips(s.people)+
    '<div class="actions"><button id="compare">古今对照 ↗</button><button id="wholeRoute">全程</button><button id="share">复制链接</button></div>'+
    '<a class="yearLink" href="'+yearLink+'">查看'+(s.approx&&s.date&&!/\d年/.test(s.date)?yearLabel(s.year)+'年的参考底图':when(s)+'的形势')+' →</a>'+
    further+(next?'<button class="continue" data-step="'+(reading.index+1)+'">下一站　'+nameAt(reading.index+1)+' · '+next.heading+' →</button>':'<button class="continue" id="finish">行至终点 · 换一篇阅读 →</button>');
  $('reader').scrollTop=0;
  $('progress').textContent=num(reading.index+1)+' / '+num(reading.route.steps.length);
  $('prevStop').disabled=reading.index===0;$('nextStop').disabled=!next;
  for(const b of $('topics').children)b.setAttribute('aria-pressed',String(reading.route.categories[0]===b.dataset.group));
  for(const b of $('track').children){
    b.setAttribute('aria-current',String(+b.dataset.step===reading.index));
    b.classList.toggle('passed',+b.dataset.step<reading.index);
  }
  const btn=$('track').children[reading.index];
  $('track').scrollLeft=btn.offsetLeft+btn.offsetWidth/2-$('track').clientWidth/2;
  document.title=reading.route.title+' · '+p.name+' | 山河纪年';
}
async function go(id,step,{read=false,auto=false}={}){
  if(!auto)pause();
  const entry=routes.find(r=>r.id===id)||routes[0];
  const number=Number.isInteger(step)&&entry.steps[step]?step:0;
  const task=++requestVersion;
  const hash='#route='+entry.id+'&step='+(number+1);
  if(!read&&location.hash!==hash)history[auto?'replaceState':'pushState'](null,'',hash);
  let next,records;
  try{
    [next,records]=await Promise.all([repository.pack('topic-'+entry.id),repository.pack('period-'+entry.steps[number].volume)]);
  }catch(err){
    if(task!==requestVersion)return;
    pause();
    $('story').innerHTML='<p>'+safe(err.message)+'</p><button id="retry">重新加载</button>';
    $('retry').onclick=()=>go(entry.id,number);
    return;
  }
  if(task!==requestVersion)return;
  const changed=next!==reading.route;
  const selected=next.steps[number];
  const snapshot=westPeriod(records,selected.year);
  store.commit('step',{route:next,index:number,period:snapshot,targetCity:null});
  if(changed){
    reading.view.expand(!!reading.route.basemap);useContinentalMap(reading.route.basemap);
    marks();
  }
  waterDefaults(selected.volume);
  $('legend').querySelector('[data-layer="streams"]').lastChild.textContent=selected.year<1?'先秦河道参照':'古河道';
  applyPeriod(snapshot,originals,records);
  reading.targetCity=null;layers.sites=true;
  if(changed||overview||auto||read||reading.view.frame.preset==='national')fitRoute();
  else reading.view.set(...project(currentSite().xy),reading.view.frame.z);
  renderStep();refresh();
}
function readRoute(){
  if(modal.open)modal.close();
  if(isCatalog()){
    requestVersion++;
    const id=new URLSearchParams(location.hash.slice(1)).get('series');
    catalog('',Object.hasOwn(collections,id)?id:'');
    return;
  }
  const q=new URLSearchParams(location.hash.slice(1));
  go(q.get('route'),Number(q.get('step'))-1,{read:true});
}
function pause(){
  clearInterval(reading.playing);reading.playing=null;
  $('playRoute').textContent='▶';
  $('playRoute').title='播放行程';$('playRoute').setAttribute('aria-label','播放行程');
}
$('playRoute').onclick=async()=>{
  if(!reading.route)return;
  if(reading.playing)return pause();
  if(reading.index===reading.route.steps.length-1)await go(reading.route.id,0);
  $('playRoute').textContent='Ⅱ';
  $('playRoute').title='暂停';$('playRoute').setAttribute('aria-label','暂停');
  reading.playing=setInterval(async()=>{
    await go(reading.route.id,reading.index+1,{auto:true});
    if(reading.index===reading.route.steps.length-1)pause();
  },6000);
};
$('prevStop').onclick=()=>reading.route&&go(reading.route.id,reading.index-1);
$('nextStop').onclick=()=>reading.route&&go(reading.route.id,reading.index+1);
$('track').onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const last=reading.route.steps.length-1;
  go(reading.route.id,e.key==='Home'?0:e.key==='End'?last:clamp(reading.index+(e.key==='ArrowLeft'?-1:1),0,last));
  $('track').children[reading.index].focus({preventScroll:true});
};
$('track').onclick=e=>{const b=e.target.closest('button');if(b)go(reading.route.id,+b.dataset.step)};
$('story').onclick=async e=>{
  const btn=e.target.closest('button');if(!btn)return;pause();
  if(btn.dataset.step)go(reading.route.id,+btn.dataset.step);
  if(btn.id==='wholeRoute'){layers.sites=true;reading.targetCity=null;fitRoute();refresh()}
  if(btn.id==='atPlace'){overview=false;focusOn(currentSite(),true)}
  if(btn.id==='compare'){overview=false;comparePair()}
  if(btn.id==='finish')catalog();
  if(btn.id==='share'){
    try{await navigator.clipboard.writeText(location.href);btn.textContent='已复制'}
    catch{window.prompt('复制链接',location.href)}
  }
};
$('home').onclick=fitRoute;
$('home').title='查看全程';$('home').setAttribute('aria-label','查看全程');
const toggleNational=$('national').onclick;
$('national').onclick=()=>{
  if(reading.view.frame.preset==='national')fitRoute();
  else{overview=false;toggleNational()}
};
for(const node of [map,document.querySelector('header'),$('reader')]){
  node.addEventListener('pointerdown',pause);
  node.addEventListener('keydown',pause);
}
map.addEventListener('wheel',()=>{pause();overview=false});
map.addEventListener('pointerdown',e=>{if(!e.target.closest('#routePins,#switches,#legend'))overview=false});
map.addEventListener('keydown',e=>{if(e.key==='Home')fitRoute()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
modal.addEventListener('close',()=>{
  if(modal.open)return;
  if(isCatalog()&&!reading.route){go(null,0);return}
  if(isCatalog())history.replaceState(null,'','#route='+reading.route.id+'&step='+(reading.index+1));
});
window.addEventListener('hashchange',readRoute);
new ResizeObserver(()=>{if(overview)fitRoute()}).observe(map);

$('sources').onclick=()=>{
  if(!reading.route)return;
  pause();
  dialog('读图与史源','<h3>'+reading.route.title+'</h3><p>'+reading.route.intro+'</p><p>'+reading.route.sources.map(source).join('<br>')+'</p>'+
    '<h3>怎样读史料标记</h3><p>“文献记载”指事情见于所列篇章。“学术推定”指约年或据文献排定的先后。“地望有异”指地点存在分歧。“后世传说”会在正文说明传说与原典的区别。</p><h3>读图</h3><p>数字按阅读顺序排列。同地多次出现时，再点地图上的数字可切换。普通虚线示意人物行程，点划线示意军事行动，具体经过地点仍需考证。仅有史事关联的站点不画箭头。转到其他人物、没有可靠行程或同地重访时，可能没有连线。</p>'+
    '<p>约年用于排列记载先后。仅标早年、晚年等阶段时，下方年表链接的年份供底图定位。途中所经国家若无确切地名，取当时国都或区域作参照。背景色块显示所选年份结束时的主要势力，元明清默认参照现代海岸与水系，较早各卷沿用城濮专题的先秦推绘。</p>'+
    '<p>地图资料来自本项目列国图、DataV、Natural Earth 及 AWS Terrain Tiles / Mapzen。<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">地形数据署名 ↗</a></p>');
};
readRoute();
