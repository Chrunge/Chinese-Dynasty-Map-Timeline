// Keep a single set of controls alive while moving between volumes.
const optionsMenu=$('options'),readerTools=$('readerTools');
readerTools.append($('territory'),$('directory'));
readerTools.insertAdjacentHTML('beforeend','<button id="readYear">本年详情 ›</button>');
$('readYear').onclick=()=>openDetail();
optionsMenu.prepend($('sources'));
document.querySelector('.axisTools').append(document.querySelector('.volume'));
$('tools').append($('national'));
$('national').setAttribute('aria-label','全国视野与本卷全图');
$('national').title='全国视野与本卷全图';
$('switches').hidden=true;
function menu(open){
  optionsMenu.hidden=!open;
  $('more').setAttribute('aria-expanded',open);
}
$('more').onclick=()=>menu(optionsMenu.hidden);
document.addEventListener('click',e=>{if(!e.target.closest('#more'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!optionsMenu.hidden){menu(false);$('more').focus()}});
$('database').onclick=()=>openLibrary();
async function copyPage(){
  try{
    await navigator.clipboard.writeText(location.href);
    $('status').textContent=location.protocol==='file:'?'已复制本机链接':'已复制链接';
    setTimeout(()=>$('status').textContent='',2300);
  }catch{window.prompt('复制此页链接',location.href)}
}
$('sharePage').onclick=copyPage;
const layerHost=document.createElement('div');
layerHost.id='layerHost';layerHost.hidden=true;
$('modal').insertBefore(layerHost,$('content'));
layerHost.append($('modes'),$('legend'));
const layerDialog=$('layers').onclick;
$('layers').onclick=()=>{
  layerDialog();
  layerHost.hidden=false;
};
modal.addEventListener('close',()=>{layerHost.hidden=true});
for(const btn of $('modes').children)btn.onclick=()=>{
  setMode(btn.dataset.mode);layerDialog();
};
for(const btn of $('legend').children){
  btn.addEventListener('click',()=>layerDialog());
}
map.insertAdjacentHTML('beforeend','<section id="polityLegend" aria-label="政权图例">'+
  '<div class="legendTitle"><button id="legendFold" aria-expanded="true"></button><button id="legendType"></button>'+
  '<select id="legendMode" aria-label="政权显示方式"><option value="toggle">显隐</option><option value="accent">突出</option><option value="solo">单独</option></select>'+
  '<button id="restore">全部</button></div><div id="countries"></div></section>');
$('legendType').onclick=()=>reading.book.domains?openDomains():$('territory').click();
$('legendFold').onclick=()=>{
  $('countries').hidden=!$('countries').hidden;
  $('legendFold').setAttribute('aria-expanded',!$('countries').hidden);
  redraw();
};
function resetPolities(){
  reading.solo=null;
  hiddenPolities.clear();reading.accent=null;domainStamp++;
  refresh();
}
$('restore').onclick=resetPolities;
$('legendMode').onchange=resetPolities;
$('countries').onclick=e=>{
  const id=e.target.closest('button')?.dataset.id;
  if(!id)return;
  switch($('legendMode').value){
    case 'solo':{
      reading.solo=reading.solo===id?null:id;
      hiddenPolities.clear();
      break;
    }
    case 'accent':reading.accent=reading.accent===id?null:id;break;
    default:if(!hiddenPolities.delete(id))hiddenPolities.add(id);
  }
  domainStamp++;refresh();
};
let legendKey='';
function refreshPolities(){
  if(!reading.period)return;
  $('polityLegend').hidden=reading.mode==='modern';
  const current=[...reading.period.active.values()];
  if(reading.solo&&(!reading.period.active.has(reading.solo)||$('legendMode').value!=='solo')){
    reading.solo=null;hiddenPolities.clear();domainStamp++;
  }
  if(reading.solo){
    hiddenPolities.clear();
    for(const p of current)if(p.id!==reading.solo)hiddenPolities.add(p.id);
  }
  if(reading.accent&&!reading.period.active.has(reading.accent)){reading.accent=null;domainStamp++}
  const key=current.map(p=>p.id+p.name+p.color).join('/')+layers.fiefs+(reading.book.west&&reading.period.year===770);
  if(legendKey!==key){
    legendKey=key;
    $('countries').innerHTML=current.map(p=>'<button data-id="'+p.id+'">'+dot(p)+p.name+'</button>').join('');
  }
  $('legendFold').textContent=reading.period.phase?.name||reading.book.title;
  const outlines=layers.domains?domainRows.filter(r=>r.record.kind==='map'):[];
  const keyRow=outlines[0]||domainRows.find(r=>r.record.kind==='line'||r.record.kind==='contested');
  $('legendType').textContent=layers.domains&&keyRow?domainDate(keyRow.record)+' · '+domainKinds[keyRow.record.kind]+' ↗':reading.book.domains?'疆域图录 ↗':'分封关系 ↗';
  for(const btn of $('countries').children){
    const id=btn.dataset.id,visible=!hiddenPolities.has(id);
    const picked=reading.accent===id;
    btn.setAttribute('aria-pressed',$('legendMode').value==='accent'?picked:visible);
    btn.classList.toggle('muted',!visible);
    btn.classList.toggle('highlight',picked);
    const path=areaPaths.get(id),name=nationLabels.get(id);
    if(path){
      path.style.display=visible?'':'none';
      path.style.opacity=picked ? .72 : reading.accent ? .1 : outlines.some(row=>row.record.state===id) ? .06 : reading.place?.id===id ? .55 : .33;
    }
    name.style.opacity=!reading.accent||picked?'1':'.42';
  }
  $('association').style.display=hiddenPolities.has('zhou')?'none':'';
}
