const modal=$('modal');
function dialog(title,html){
  $('heading').textContent=title;$('content').innerHTML=html;
  modal.showModal();modal.scrollTop=0;
}
$('close').onclick=()=>modal.close();
modal.onclick=e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
};
$('find').onclick=()=>{
  dialog(reading.book.timeline?'查找年份与地名':'查找地名','<input type="search" id="search" aria-label="搜索地名、君主或史事" placeholder="古今地名、君主或史事">'+libraryEntry()+'<div id="results"></div>');
  if(reading.book.journeys)return searchJourneys();
  if(reading.book.timeline)$('search').placeholder='输入前121年、公元25年、古今地名或史事';
  const waters=landscape.wetlands.map(([name,x,y])=>({name,water:[x,y]}));
  const register=(reading.book.register||[]).slice().sort((a,b)=>Number(b.start>=reading.period.year&&reading.period.year>=b.end)-Number(a.start>=reading.period.year&&reading.period.year>=a.end));
  const items=[...register,...reading.book.events,...places.values(),...waters,...cities];
  function results(){
    const query=$('search').value.trim();
    quickLookup($('search'));
    const jump=yearOptions(query);
    $('results').innerHTML=jump+items.map((p,i)=>{
      if(p.aliases){
        if(!query||![p.name,...p.aliases,p.modern,p.now].some(t=>t.includes(query)))return '';
        return '<button data-i="'+i+'">◇ '+p.name+'<small>'+p.modern+' · '+westRange(p)+'</small></button>';
      }
      if(p.water)return query&&p.name.includes(query)?'<button data-i="'+i+'">'+p.name+'<small>古湖泽</small></button>':'';
      if(p.tier){
        if(!query||!(p.tier===3?p.name:p.name+'市').includes(query)&&!p.province.includes(query))return '';
        return '<button data-i="'+i+'"><i class="modernKey"></i>'+p.name+'<small>现代 · '+p.province+'</small></button>';
      }
      const name=p.key?p.title:p.name===p.city?p.name+'国':p.name+' · '+p.city;
      const terms=p.key?[p.title,p.short,p.place,p.now,...(reading.book.timeline?[westYear(p.year)]:[])]:[p.name+'国',p.city,p.king,p.now];
      if(reading.book.timeline&&!p.key)terms.push(...westSearchTerms(p.id));
      if(!reading.book.timeline&&p.id==='jin')terms.push('重耳');
      if(!terms.some(t=>t?.includes(query)))return '';
      return '<button data-i="'+i+'">'+(p.key?'<i class="pinKey"></i>':dot(p))+name+'<small>'+(p.key?(reading.book.timeline?westYear(p.year)+' · ':'')+p.place:p.now)+'</small></button>';
    }).join('')+crossPlaces(query)||'<p>暂未收录。年份范围为约前1046年至'+westYear(volumes.at(-1).last)+'。</p>';
  }
  $('search').oninput=results;
  $('search').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('button')?.click();
  };
  $('results').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.year){modal.close();jumpYear(b);return}
    if(b.dataset.href){navigateBook(b.dataset.href);return}
    const chosen=items[b.dataset.i];
    if(chosen.aliases){
      modal.close();
      showYear(clamp(reading.period.year,chosen.end,chosen.start),null,chosen.id,{focus:true});
    }else if(chosen.water){
      modal.close();layers.wetlands=true;
      if(reading.mode==='modern')setMode('compare');
      reading.view.set(...project(chosen.water),1.1);redraw();
    }else if(chosen.tier){modal.close();locateCity(chosen)}else if(reading.book.timeline)westFound(chosen,$('search').value.trim());else select(chosen);
  };
  results();$('search').focus();
};
$('layers').onclick=()=>{
  const names={coasts:'古岸带与海陆变化',wetlands:'古湖泊与沼泽',modernWater:'现代主要河流与湖泊',borders:'现代省级区划',modernCities:'现代城市和县区',areas:'诸侯活动中心',nations:'国名',cities:'都邑与区域标记',sites:'史事地点',streams:'古水系示意',land:'山名与其他地名',relief:'地形晕渲'};
  if(mapLayers.entries.length)names.domains='疆域与设治';
  if(reading.book.timeline){names.areas=reading.book.west?'封国与王畿':'主要势力范围';names.coasts='古岸带参照';names.wetlands='古湖泽参照'}
  if(reading.book.journeys)names.sites='专题站点与连线';
  if(layers.modernBase)Object.assign(names,{streams:'先秦河道参照',coasts:'先秦岸带参照',wetlands:'先秦湖泽参照'});
  const modernKey=key=>['borders','modernCities'].includes(key)||(key==='modernWater'&&!layers.modernBase);
  const visible=key=>layers[key]&&layerAvailable(key);
  const choices=Object.entries(names).filter(([key])=>!reading.book.timeline||reading.book.journeys||
    !Array.from($('legend').children).some(btn=>btn.dataset.layer===key&&!btn.hidden));
  dialog('图层',choices.map(([key,title])=>
    '<label><input type="checkbox" value="'+key+'" '+(visible(key)?'checked':'')+'>'+title+'</label>'
  ).join('')+'<p>放大可见更多地名，中原部分地区标到县区。选择史事时会自动显示对应地点。</p>');
  for(const el of $('content').querySelectorAll('input'))el.onchange=()=>{
    layers[el.value]=el.checked;
    if(el.checked&&modernKey(el.value)&&reading.mode==='ancient'){
      for(const key of Object.keys(names))if(modernKey(key))layers[key]=key===el.value;
      reading.mode='compare';
    }
    if(el.checked&&!layerAvailable(el.value)){
      reading.mode='compare';
      for(const input of $('content').querySelectorAll('input'))input.checked=visible(input.value);
    }
    refresh();
  };
};
