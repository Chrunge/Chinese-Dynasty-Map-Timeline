function personChips(ids){
  return ids?.length?'<div class="peopleLinks">'+ids.map(id=>'<button data-person="'+id+'">'+safe(reading.book.personNames[id])+' ↗</button>').join('')+'</div>':'';
}
const topicHref=(id,step=1)=>'journeys.html#route='+id+'&step='+step;
function bookLink(entry){
  return '<a class="libRow" href="'+entry.url+'">'+safe(entry.title)+'<small>'+safe(entry.place)+' · '+volumes.find(v=>v.volume===entry.volume).title+' ↗</small></a>';
}
function libraryEntry(){
  return '<button class="openLibrary" data-library>查全库 · 人物、史事、地名等七类资料 →</button><div id="quickLibrary"></div>';
}
async function quickLookup(input){
  const dest=$('quickLibrary'),q=input.value.trim();
  if(!dest)return;
  dest.innerHTML='';
  if(!q||parseYear(q)!=null)return;
  try{
    const db=await repository.pack('library');
    if(!dest.isConnected||q!==input.value.trim())return;
    const people=db.names.filter(p=>[p.name,...p.aliases].includes(q));
    dest.innerHTML=people.map(personButton).join('')+Object.values(db.events).flatMap(e=>e.entries)
      .filter(e=>e.title===q&&e.volume!==reading.book.volume).slice(0,4).map(bookLink).join('');
  }catch(err){dest.textContent=err.message}
}
function personButton(p){
  return '<button class="libRow" data-person="'+p.id+'">'+safe(p.name)+'<small>'+safe([...p.eras,p.role].join(' · '))+' ↗</small></button>';
}
function eventCard(record){
  return '<section class="libCard"><b>'+westYear(record.year)+'</b>'+record.entries.map(bookLink).join('')+
    record.topics.map(t=>'<a href="'+t.url+'">'+safe(t.title)+' →</a>').join('　')+'</section>';
}
const libState={q:'',tab:'全部',limit:30};
function placeCards(items,year){
  const cards=new Map();
  for(const p of items){
    if(!cards.has(p.id))cards.set(p.id,[]);
    cards.get(p.id).push(p);
  }
  return [...cards.values()].map(list=>{
    const p=list[0],line=placeGroups.find(g=>g.id===p.lineage);
    const start=Math.max(...list.map(p=>p.start)),end=Math.min(...list.map(p=>p.end));
    const links=list.map(r=>{
      const href=year!=null&&year<=r.start&&year>=r.end?r.href.replace(/year=[^&]+/,'year='+yearParam(year)):r.href;
      return '<a href="'+href+'">'+safe(r.title)+' ↗</a>';
    });
    return '<section class="libCard"><b>'+safe(p.name)+' · 今'+safe(p.modern)+'</b>　'+(p.volume==='journeys'?'专题站点':westRange({start,end}))+
      '<br><small>'+safe([line?.label,...p.terms.slice(2)].filter(Boolean).join(' · '))+'</small><div class="placeBooks">'+links.join(' ')+'</div></section>';
  });
}
function libraryResults(db){
  const q=libState.q.trim().toLowerCase(),year=q?parseYear(q):null,match=s=>String(s||'').toLowerCase().includes(q);
  const persons=db.names.filter(p=>[p.name,...p.aliases,p.role].some(match));
  const related=new Set(persons.flatMap(p=>p.topics));
  const eventIds=new Set(persons.flatMap(p=>p.events));
  const sections={
    人物:persons.map(personButton),
    史事:Object.values(db.events).filter(e=>eventIds.has(e.id)||e.year===year||e.entries.some(r=>match(r.title)||match(r.place))).map(eventCard),
    专题:db.topics.filter(t=>related.has(t.id)||t.years.includes(year)||[t.title,t.id,t.tag,...t.categories,...t.terms].some(match))
      .map(t=>'<a class="libRow" href="'+topicHref(t.id)+'">'+safe(t.title)+'<small>'+safe(t.categories[0])+' →</small></a>'),
    地名:[]
  };
  const direct=placeIndex.filter(p=>p.terms.some(match)||p.start>=year&&year>=p.end&&year!==null);
  const relatedNames=new Set(direct.map(p=>p.lineage).filter(Boolean));
  for(const g of placeGroups)if(match(g.label))relatedNames.add(g.id);
  const locations=[...direct,...placeIndex.filter(p=>relatedNames.has(p.lineage)&&!direct.includes(p))];
  sections.地名=placeCards(locations,year);
  for(const [tab,kind] of Object.entries(extraCollections)){
    const list=db.lookup[kind].filter(terms=>terms.some(match));
    sections[tab]=list.map(([id,title,...aliases])=>{
      const hint=kind==='polities'?aliases.join('、'):sourceScope(id);
      return '<button class="libRow" data-kind="'+kind+'" data-record="'+safe(id)+'">'+safe(title)+'<small>'+safe(hint)+' →</small></button>';
    });
  }
  const all=libState.tab==='全部';
  $('libTabs').innerHTML=['全部',...Object.keys(sections)].map(k=>'<button data-tab="'+k+'" aria-pressed="'+(k===libState.tab)+'">'+k+(all||!sections[k]?'':' '+sections[k].length)+'</button>').join('');
  $('libList').innerHTML=Object.entries(sections).filter(([k,rows])=>(all||k===libState.tab)&&rows.length)
    .map(([k,rows])=>'<h3>'+k+' · '+rows.length+'</h3>'+rows.slice(0,all?4:libState.limit).join('')+
      (rows.length>(all?4:libState.limit)?'<button class="libMore" data-more="'+k+'">查看更多'+k+' →</button>':'')).join('')||'<p>没有匹配的资料。可以换一个名称或年份。</p>';
}
let libraryView=0;
async function openLibrary(query=libState.q,tab='全部'){
  const view=++libraryView;
  Object.assign(libState,{q:query,tab,limit:30});
  dialog('历史资料库','<input id="libQuery" type="search" placeholder="试试孔明、赤壁之战、武昌或1912年" aria-label="查询历史资料"><div id="libTabs"></div><div id="libList">正在读取索引…</div>');
  const input=$('libQuery');
  input.value=query;input.focus();
  try{
    const db=await repository.pack('library');
    if(view!==libraryView||!input.isConnected)return;
    const update=()=>{libState.q=input.value;libraryResults(db);modal.scrollTop=0};
    input.oninput=()=>{libState.limit=30;update()};
    $('libTabs').onclick=e=>{if(e.target.dataset.tab){libState.tab=e.target.dataset.tab;libState.limit=30;update()}};
    $('libList').onclick=e=>{
      const button=e.target.closest('[data-record]');
      if(button)return showRecord(button.dataset.kind,button.dataset.record);
      const k=e.target.dataset.more;
      if(k){libState.limit=libState.tab===k?libState.limit+30:30;libState.tab=k;libraryResults(db)}
    };
    update();
  }catch(err){if(input.isConnected)$('libList').textContent=err.message}
}
async function showPerson(id){
  const view=++libraryView;
  dialog('人物资料','<div id="libProfile">正在读取人物资料…</div>');
  const el=$('libProfile');
  try{
    const db=await repository.pack('library'),item=db.names.find(p=>p.id===id);
    if(!item)throw Error('人物编号未收录');
    const pack=await repository.pack('people-'+item.book);
    if(view!==libraryView||!el.isConnected)return;
    const p=pack.people[id];
    $('heading').textContent=p.name;
    const refs=r=>r.sources.map(k=>{
      const s=pack.sources[k];return '<a href="'+safe(s.url)+'" target="_blank" rel="noopener">'+safe(s.title)+' ↗</a>';
    }).join('　');
    const section=(heading,rows)=>rows.length?'<h3>'+heading+'</h3>'+rows.join(''):'';
    const date=(y,approx)=>y==null?'':(approx||y>841?'约':'')+yearLabel(y)+'年';
    const account=a=>'<p>'+safe(a.text)+'</p>'+
      (a.reference?'<small>年表 · '+westYear(a.reference.year)+' · '+safe(a.reference.title)+'</small><br>':'')+
      (a.eventId?db.events[a.eventId].entries.map(bookLink).join(''):'')+'<small>'+refs(a)+'</small>';
    function cards(rows,byDate){
      const groups=new Map();
      for(const a of rows){
        const key=a.episode||a.uid;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(a);
      }
      const list=[...groups.values()];
      if(byDate)list.sort(([a],[b])=>(b.year??-Infinity)-(a.year??-Infinity));
      return list.map(([a,...others])=>{
        const title=[date(a.year,a.approx),a.label].filter(Boolean).join(' · ');
        const parallel=others.map(b=>'<details><summary>'+safe(db.titles[b.book]+' · '+b.label)+'</summary>'+account(b)+'</details>').join('');
        return '<section class="libCard"><b>'+safe(title)+'</b>'+
          (others.length?'<br><small>'+safe(db.titles[a.book])+'</small>':'')+account(a)+parallel+'</section>';
      });
    }
    el.innerHTML='<button data-lib-back class="libMore">← 返回资料库</button><a class="profileLink" href="west.html#person='+id+'">人物链接 ↗</a>'+
      (p.aliases.length?'<p>'+safe(p.aliases.join(' · '))+'</p>':'')+
      p.records.map((r,i)=>'<details '+(i?'':'open')+'><summary>'+db.titles[r.book]+' · '+safe(r.role)+'</summary><p>'+safe(r.summary.replace(/^[^。]*人物ID（[^）]+）。/,'').replaceAll('；','。'))+'</p><small>'+refs(r)+'</small></details>').join('')+
      section('相关专题',p.topics.map(t=>'<a class="libRow" href="'+topicHref(t.id,t.step)+'">'+safe(t.title)+'<small>第 '+t.step+' 站 →</small></a>'))+
      section('相关史事',p.events.map(id=>eventCard(db.events[id])))+
      section('传记章节',cards(p.stages,true))+
      section('履历与年表线索',cards(p.activities,false));
  }catch(err){if(el.isConnected)el.textContent=err.message}
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button){
    const link=e.target.closest('#libList a,#libProfile a,#quickLibrary a');
    if(link&&!link.target&&!e.ctrlKey&&!e.metaKey){
      if(link.matches('.profileLink')&&link.href===location.href)e.preventDefault();
      else modal.close();
    }
    return;
  }
  if(button.hasAttribute('data-library'))openLibrary($('search')?.value||$('query')?.value||'');
  if(button.hasAttribute('data-lib-back'))openLibrary(libState.q,libState.tab);
  if(button.dataset.person){
    if($('search')||$('query'))Object.assign(libState,{q:$('search')?.value||$('query')?.value||'',tab:'全部'});
    showPerson(button.dataset.person);
  }
});
