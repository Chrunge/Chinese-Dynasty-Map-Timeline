const extraCollections={政权:'polities',疆域:'territories',史源:'sources'};
function sourceScope(id){
  const scope=id.split('/')[0];
  return volumes.find(v=>v.volume===scope)?.title||({timeline:'朝代时间线',gazetteer:'地名与沿革',people:'人物',topics:'专题',domains:'疆域图录'})[scope]||scope;
}
function mapRecord(volume,year,place,label){
  const address=volume+'.html#year='+yearParam(year)+(place?'&place='+encodeURIComponent(place):'');
  return '<a class="libRow" href="'+address+'">'+safe(sourceScope(volume))+' · '+safe(label)+'<small>查看地图 ↗</small></a>';
}
function referenceLink(row){
  return '<a class="libRow" href="'+safe(row.url)+'" target="_blank" rel="noopener">'+safe(row.title)+'<small>'+safe(sourceScope(row.id))+' ↗</small></a>';
}
async function recordBody(kind,row){
  if(kind==='sources')return referenceLink(row);
  if(kind==='polities'){
    const notes=new Set(row.chronologies.filter(c=>c.reason).map(c=>'年表所列时段为'+westRange(c)+'。'+c.reason));
    return [...notes].map(text=>'<p>'+safe(text)+'</p>').join('')+row.spans.map(s=>{
      const names=[...new Set([s.name,...s.seats.map(p=>p.name)].filter(Boolean))];
      return mapRecord(s.volume,s.start,s.localId,names.join('、')+' · '+westRange(s));
    }).join('');
  }
  const type=({activity:'活动区域',fief:'西周分封'})[row.kind]||domainKinds[row.kind];
  const year=row.start??row.owners.find(([,id])=>id)[0];
  const label=row.start!=null?domainDate(row):westYear(year);
  const sources=await repository.related(kind,row.id,'sources');
  return '<p>'+safe(type)+' · '+safe(row.note||row.relation?.join('，')||'颜色表示所选年份的主要势力。')+'</p>'+
    mapRecord(row.volume,year,null,label)+sources.map(referenceLink).join('');
}
async function showRecord(kind,id){
  const view=++libraryView;
  dialog('历史资料','<button data-lib-back class="libMore">← 返回资料库</button><div id="libProfile">正在读取资料…</div>');
  const el=$('libProfile');
  try{
    const row=await repository.get(kind,id);
    if(!row)throw Error('未找到这条资料');
    const html=await recordBody(kind,row);
    if(view!==libraryView||!el.isConnected)return;
    $('heading').textContent=row.title;
    el.innerHTML=html;
  }catch(error){if(el.isConnected)el.textContent=error.message}
}
