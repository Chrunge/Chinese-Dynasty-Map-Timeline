const eraNotes={
 west:'周人从关中向东经营河洛，营建成周。沿着黄河与济水，封国把王室与东方各地联系起来。',
 spring:'平王东迁后，周王室居洛邑。齐、晋先后会盟诸侯，晋楚争夺中原，吴越在东南兴起。',
 war:'三家分晋、田氏代齐改变了列国格局。秦越过崤函向东扩张，最终兼并六国。',
 'qin-han':'秦以郡县统辖各地。两汉先后建都长安、洛阳，经营河西与西域，汉末州郡割据。',
 'three-kingdoms':'汉末群雄割据，官渡与赤壁两战改变南北形势。魏、蜀、吴鼎立，至西晋灭吴再归一统。',
 'wei-jin-nan-bei':'西晋统一后不久，晋室南渡。北方政权更迭，江南历经宋、齐、梁、陈，最终由隋统一。',
 'sui-tang':'隋修运河贯通南北。唐以长安、洛阳为两京，经营西域。安史之乱后，藩镇势力日重。',
 'five-dynasties':'中原五朝相继，江南、岭南与巴蜀诸国并立。北宋建立后逐步收取南方各国和北汉。',
 'liao-jin-song':'宋、辽、西夏长期并立。金灭辽及北宋后，南宋与金隔淮对峙，蒙古继而南下。',
 yuan:'蒙古诸部统一后向外扩展。忽必烈定国号为元，定都大都。元军南下，临安与崖山相继失守。',
 ming:'明初定都南京，永乐年间迁都北京。北方沿边设镇，东南海防与东北辽事先后成为重心。',
 qing:'后金兴起于辽东，改国号为清。入关后定都北京，逐步统一各地。辛亥革命后，清帝于1912年退位。'
};
const reader=$('reader');
let listBook,selectedRow;
map.insertAdjacentHTML('beforeend','<div id="mapNote" hidden><button id="dismiss" aria-label="关闭地点提示">×</button><b></b><small></small><button id="pinFocus">定位</button><button id="pinRead">详情 ›</button></div>');
function focusItem(){
  if(!reading.place&&!reading.chapter)return;
  if(reading.mode==='modern')reading.mode='compare';
  layers[reading.place?'cities':'sites']=true;
  focusOn(reading.place||reading.chapter,true);refresh();
}
$('dismiss').onclick=()=>$('mapNote').hidden=true;
$('pinFocus').onclick=focusItem;
$('pinRead').onclick=()=>openDetail();
function openDetail(){
  stop();
  renderWest();
  $('detailPane').hidden=false;
  for(const el of reader.children)if(el!==$('detailPane'))el.inert=true;
  $('detailPane').scrollTop=0;
  if(reader.contains(document.activeElement)||document.activeElement===document.body)$('closeDetail').focus({preventScroll:true});
}
function closeDetail(){
  $('detailPane').hidden=true;
  for(const el of reader.children)el.inert=false;
}
$('closeDetail').onclick=closeDetail;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open)closeDetail()});
function revealEvent(force=false){
  const list=$('eventList'),row=selectedRow;
  if(!row||!list.clientHeight)return;
  const top=row.offsetTop-list.offsetTop;
  if(force||top<list.scrollTop||top+row.offsetHeight>list.scrollTop+list.clientHeight)
    list.scrollTop=Math.max(0,top-Math.max(0,Math.min(list.clientHeight*.22,list.clientHeight-row.offsetHeight)));
}
new ResizeObserver(()=>revealEvent()).observe($('eventList'));
function renderEvents(){
  const {year,active}=reading.period;
  const list=$('eventList');
  const bookChanged=listBook!==reading.book;
  if(bookChanged){
    listBook=reading.book;
    $('eraName').textContent=reading.book.title;
    $('eraDates').textContent=westRange({start:reading.book.start,end:reading.book.last});
    $('eraNote').textContent=eraNotes[reading.book.volume];
    $('eventCount').textContent=reading.book.events.length+' 件';
    list.innerHTML=reading.book.events.map((e,i)=>'<section class="entry"><button data-row="'+i+'"><time>'+shortYear(e.year)+'年</time><strong>'+safe(e.title)+'</strong></button></section>').join('');
  }
  const centers=[...active.values()].filter(p=>p.kind!=='region').sort((a,b)=>b.lands.length-a.lands.length);
  const top=centers.slice(0,3).map(p=>p.name+' · '+p.city);
  $('capitals').textContent=top.length?'都邑与驻地　'+top.join('　'):'';
  $('capitals').title=centers.map(p=>p.name+' · '+p.city).join('，');
  const idx=reading.chapter?reading.book.events.indexOf(reading.chapter):reading.book.events.findIndex(e=>e.year<year);
  const row=list.children[idx<0?list.children.length-1:idx];
  if(selectedRow){
    selectedRow.classList.remove('near');
    selectedRow.firstElementChild.removeAttribute('aria-current');
    selectedRow.querySelector('.abstract')?.remove();
  }
  selectedRow=row;
  if(reading.chapter){
    row.firstElementChild.setAttribute('aria-current','true');
    row.insertAdjacentHTML('beforeend','<div class="abstract"><p>'+safe(reading.chapter.paragraphs[0])+'</p><button data-focus>定位</button><button data-read>读详情 →</button></div>');
  }else if(row)row.classList.add('near');
  revealEvent(bookChanged);
  const item=reading.place||reading.chapter;
  $('mapNote').hidden=!item;
  if(item){
    $('mapNote').querySelector('b').textContent=reading.place?reading.place.name:reading.chapter.title;
    $('mapNote').querySelector('small').textContent=(item.city||item.place)+' · '+item.now;
  }
  if(reading.place||!$('detailPane').hidden)openDetail();
  else $('story').replaceChildren();
  document.title=(reading.place?.name||reading.chapter?.title||reading.book.title)+' · '+westYear(year)+' | 山河纪年';
}
$('eventList').onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.hasAttribute('data-focus'))focusItem();
  else if(btn.hasAttribute('data-read'))openDetail();
  else select(reading.book.events[+btn.dataset.row]);
};
