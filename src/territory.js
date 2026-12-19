// Each entry opens the corresponding view without moving away from this time volume.
const relations={王畿:'#ad3822',同姓:'#326c80',异姓:'#a37324',先代之后:'#6b5289',附庸:'#71782f',区域参照:'#76736a'};
function fiefAt(id){
  if(id==='qin'&&reading.period.year===770)return ['异姓','嬴姓 · 秦襄公','护送平王东迁后，秦由附庸列为诸侯。'];
  return reading.book.fiefs[id];
}
function colorFiefs(){
  if(!reading.book.west)return;
  for(const [id,p] of places){
    const tone=layers.fiefs?relations[fiefAt(id)[0]]:p.color;
    areaPaths.get(id)?.setAttribute('fill',tone);
    nationLabels.get(id).style.setProperty('--tone','color-mix(in srgb,'+tone+' 74%, #111 26%)');
  }
  $('fiefKey').hidden=!layers.fiefs||reading.mode==='modern';
}
function distribution(){
  const rows=Object.keys(relations).map(type=>{
    const items=[...reading.period.active.values()].filter(p=>fiefAt(p.id)[0]===type);
    return items.length?'<h3 style="color:'+relations[type]+'">'+type+'</h3>'+items.map(p=>
      '<button data-state="'+p.id+'"><b>'+p.name+' · '+p.city+'</b><small>'+fiefAt(p.id)[1]+'</small></button>').join(''):'';
  });
  return '<p>按本年已经出现的封国分组。点选可查看受封者与地望。</p><label><input id="groupColors" type="checkbox" '+(layers.fiefs?'checked':'')+'>在地图上按分封关系着色</label>'+rows.join('');
}
function transfers(){
  const entries=[];
  for(const area of reading.book.areas)area.owners.forEach(([year,id],i)=>{
    const from=area.owners[i-1]?.[1];
    if(!from||year>reading.book.start||year<reading.book.last||id==='-'||from==='-')return;
    entries.push([year,area.name+'　'+polityName(from,year+1)+' → '+polityName(id,year),area.name]);
  });
  for(const v of reading.book.variants){
    const before=reading.book.variants.find(p=>p.state===v.state&&p.end===v.start+1)||originById.get(v.state);
    if(!before||before.city===v.city||v.start>=reading.book.start||!westPeriod(reading.book,v.start+1).active.has(v.state))continue;
    entries.push([v.start,polityName(v.state,v.start)+'　中心移至'+v.city,'',v.state]);
  }
  return '<p>查看主要都邑与势力范围的变化。部分年份是分期示意，色块仅表示这一带的主要势力。点击一行定位。</p>'+
    entries.sort(([a],[b])=>b-a).map(([year,title,land,seat])=>'<button data-date="'+year+'" data-land="'+land+'" data-seat="'+(seat||'')+'"><b>'+title+'</b><small>'+westYear(year)+'</small></button>').join('');
}
$('directory').insertAdjacentHTML('beforebegin','<button id="territory">'+(reading.book.west?'分封关系':'版图变迁')+'</button>');
{
  $('map').insertAdjacentHTML('beforeend','<div id="fiefKey" hidden>'+Object.entries(relations).map(([name,color])=>'<span><i class="dot" style="--tone:'+color+'"></i>'+name+'</span>').join('')+'</div>');
}
$('territory').onclick=()=>{
  dialog(reading.book.west?westYear(reading.period.year)+' · 分封关系':'版图变迁','<div class="ledger">'+(reading.book.west?distribution():transfers())+'</div>');
  if(reading.book.domains){
    $('content').insertAdjacentHTML('afterbegin','<button class="domainMore">查看疆域与设治图录 →</button>');
    $('content').querySelector('.domainMore').onclick=()=>openDomains();
  }
  if(reading.book.west)$('groupColors').onchange=e=>{
    layers.fiefs=e.target.checked;
    if(layers.fiefs){layers.areas=layers.nations=true;if(reading.mode==='modern')reading.mode='compare'}
    refresh();if(!$('detailPane').hidden)renderWest();
  };
  $('content').querySelector('.ledger').onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    modal.close();
    if(btn.dataset.state)select(reading.period.active.get(btn.dataset.state));
    else {
      const {date,land,seat}=btn.dataset;
      showYear(+date,null,seat,{home:true,focus:!!seat});
      if(land)locateLand(land);
    }
  };
};

function locateLand(name){
  const area=reading.book.areas.find(r=>r.name===name);
  if(!area)return;
  const center=[0,1].map(i=>area.points.reduce((sum,p)=>sum+p[i],0)/area.points.length);
  layers.areas=true;
  if(reading.mode==='modern')reading.mode='compare';
  reading.view.set(...project(center),.68);
  $('landFocus').setAttribute('d',curve(area.points,true));
  $('status').textContent=name+' · '+westYear(reading.period.year);
  clearTimeout(locateLand.timer);
  locateLand.timer=setTimeout(()=>$('status').textContent='',2000);
  refresh();
}
$('areas').insertAdjacentHTML('beforeend','<path id="landFocus" fill="#ffdb7f" fill-opacity=".28" stroke="#9b4923" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="5 5"/>');

function landList(lands,year){
  if(!reading.book.dataset)return '<div class="change">图中据点　'+lands.map(a=>a.name).join('、')+'</div>';
  return '<details class="change"><summary>图中活动区域 · '+lands.length+' 处</summary>'+
    '<p class="geography">右侧年份是本图开始采用这一归属的时间，部分为分期取年。</p>'+
    lands.map(a=>{
      const [from]=a.owners.findLast(([y])=>y>=year);
      return '<button class="landLink areaDate" data-land="'+a.name+'">'+a.name+' ↗<small>'+westYear(from)+'起</small></button>';
    }).join('')+'</details>';
}
