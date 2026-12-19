// Topic membership is many-to-many. Period filters look at each step.
function source(key){
  const entry=reading.book.sources[key];
  const [name,path]=Array.isArray(entry)?entry:['《史记·'+entry+'》','史記/卷'+String(key).padStart(3,'0')];
  const href=path.startsWith('https://')?path:'https://zh.wikisource.org/zh-hans/'+path;
  return '<a target="_blank" rel="noopener" href="'+safe(href)+'">'+safe(name)+' ↗</a>';
}
function topicMatch(topic,step,q){
  const site=reading.book.sites[step.site];
  return [topic.id,topic.title,topic.tag,...topic.categories,...(step.people||[]).map(id=>reading.book.personNames[id]),step.actor,step.heading,topic.intro,repository.peek('text')?.[topic.id]?.[topic.steps.indexOf(step)],site.name,site.modern,site.now,when(step),step.date]
    .some(t=>t?.toLowerCase().includes(q.toLowerCase()));
}
function textLookup(input,refresh){
  if(!input.value.trim()||repository.peek('text'))return;
  repository.pack('text').then(()=>{if(input.isConnected)refresh()}).catch(err=>{if(input.isConnected)$('quickLibrary').textContent=err.message});
}
function pickTopic(event){
  const btn=event.target.closest('[data-route]');
  if(!btn)return;
  modal.close();overview=true;go(btn.dataset.route,Number(btn.dataset.step)||0);
}
const collections={people:'人物生平',campaigns:'军事行动',changes:'历史变迁'};
const isCatalog=()=>new URLSearchParams(location.hash.slice(1)).has('catalog');
function catalog(category='',series=''){
  pause();
  dialog('历史专题','<div class="catalogPage">'+
    '<div class="filters"><input type="search" id="query" placeholder="搜专题、人物、古今地名" aria-label="搜索专题">'+
    '<select id="era" aria-label="时期"><option value="">全部时期</option>'+volumes.filter(v=>reading.book.periods[v.volume]).map(v=>'<option value="'+v.volume+'">'+v.title+'</option>').join('')+'</select></div>'+
    '<div class="seriesRow"><span>专题选读</span>'+Object.entries(collections).map(([id,name])=>
      '<button data-series="'+id+'">'+name+' · '+routes.filter(t=>t.tag===name).length+'</button>').join('')+libraryEntry()+'</div><div class="groupFilter">'+['',...reading.book.categories].map(c=>'<button data-group="'+c+'">'+(c||'全部')+'</button>').join('')+'</div>'+
    '<div class="catalogSummary"><div id="total" aria-live="polite"></div><div class="chips" id="chengpuLink" hidden><a href="chengpu.html">春秋 · 城濮之战四幕 ↗</a></div></div><div id="cards"></div><div id="landscapesList"></div></div>');
  const grid=$('cards'),input=$('query'),era=$('era');
  function update(){
    const q=input.value.trim();
    quickLookup(input);textLookup(input,update);
    for(const b of modal.querySelectorAll('[data-series]'))b.setAttribute('aria-pressed',String(b.dataset.series===series));
    const list=routes.filter(t=>(!series||t.tag===collections[series])&&(!category||t.categories.includes(category))&&
      t.steps.some(s=>(!era.value||s.volume===era.value)&&topicMatch(t,s,q)));
    for(const button of $('content').querySelectorAll('[data-group]'))button.setAttribute('aria-pressed',String(!series&&button.dataset.group===category));
    $('total').textContent=list.length+' 篇 · '+list.reduce((sum,t)=>sum+t.steps.length,0)+' 站';
    grid.innerHTML=list.map(t=>{
      const i=t.steps.findIndex(s=>(!era.value||s.volume===era.value)&&topicMatch(t,s,q));
      const span=t.volumes.map(k=>reading.book.periods[k].title).join('、');
      return '<button data-route="'+t.id+'" data-step="'+i+'" aria-current="'+(reading.route?.id===t.id)+'">'+
        '<small>'+span+'　'+t.categories[0]+'　'+t.steps.length+' 站</small><b>'+t.title+'</b>'+
        '<span>'+(i?'从第 '+(i+1)+' 站读起 · '+t.steps[i].heading:t.intro)+'</span></button>';
    }).join('');
    const feature=(!series||series==='campaigns')&&(!category||['战争与事件','外交与会盟'].includes(category))&&
      (!era.value||era.value==='spring')&&['城濮之战','晋入曹','践土之盟','温之会','晋文公','重耳','前632年'].some(s=>s.includes(q));
    $('chengpuLink').hidden=!feature;
    const extras=!series&&(!category||category==='山河变迁')&&(!era.value||era.value==='spring')?
      reading.book.extras.filter(item=>!q||item.title.includes(q)):[];
    $('landscapesList').innerHTML=extras.length?'<h3>城濮专题 · 山河变迁</h3><div class="chips">'+extras.map(item=>'<a href="'+item.url+'">'+item.title+' ↗</a>').join('')+'</div>':list.length||feature?'':'<p>没有匹配的专题。可切换到“全部”或换个地名。</p>';
    modal.scrollTop=0;
  }
  input.oninput=era.onchange=update;
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)(grid.querySelector('button')||document.querySelector('#chengpuLink:not([hidden]) a'))?.click()};
  modal.querySelector('.seriesRow').onclick=e=>{
    const id=e.target.closest('button')?.dataset.series;
    if(!id)return;
    series=id===series?'':id;category='';update();
  };
  $('content').querySelector('.groupFilter').onclick=e=>{
    const b=e.target.closest('button');if(b){category=b.dataset.group;series='';update()}
  };
  grid.onclick=pickTopic;
  update();
}
function setupCatalog(){
  $('topics').innerHTML=reading.book.categories.map(c=>'<button data-group="'+c+'">'+c+'</button>').join('');
  $('topics').onclick=e=>{const btn=e.target.closest('button');if(btn)catalog(btn.dataset.group)};
  $('catalog').onclick=()=>catalog();
}
function searchJourneys(){
  pause();
  $('heading').textContent='查找专题与站点';
  const input=$('search');
  input.placeholder='人物、地点、年代或史事';
  input.oninput=()=>{
    const q=input.value.trim();
    quickLookup(input);textLookup(input,input.oninput);
    $('results').innerHTML=routes.map(r=>{
      const rows=r.steps.map((s,i)=>{
        if(q&&!topicMatch(r,s,q))return '';
        return '<button data-route="'+r.id+'" data-step="'+i+'">'+num(i+1)+'　'+sites[s.site].name+' · '+s.heading+'<small>'+when(s)+'</small></button>';
      }).join('');
      return rows?'<h3>'+r.title+'</h3>'+rows:'';
    }).join('')||'<p>未找到相关站点。</p>';
  };
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('button')?.click()};
  input.oninput();$('results').onclick=pickTopic;input.focus();
}
