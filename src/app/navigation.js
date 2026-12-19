// Human dates in the search box, stable positive BCE / CE-prefixed years in links.
function yearOptions(query){
  if(!query)return '';
  const years=[...new Set(['CE','BCE'].map(era=>parseYear(query,era)))].filter(Number.isInteger);
  return years.flatMap(year=>{
    // Keep every valid volume visible for dates shared by two chapters.
    const matches=volumes.filter(v=>year<=v.start&&year>=v.last);
    const first=volumeFor(matches,year,reading.book.volume);
    return matches.sort((a,b)=>Number(b===first)-Number(a===first)).map(book=>
      '<button data-year="'+year+'" data-volume="'+book.volume+'">'+westYear(year)+'<small>'+book.title+' · 查看地图 →</small></button>');
  }).join('');
}
function jumpYear(btn){
  const y=Number(btn.dataset.year);
  if(reading.book.timeline&&!reading.book.journeys)goYear(y,btn.dataset.volume);
  else location.href=btn.dataset.volume+'.html#year='+yearParam(y);
}
function historicalPlace(site){
  const basis=reading.book.sources.find(s=>s.id===site.source).title;
  const events=reading.book.events.filter(e=>e.place===site.name&&site.start>=e.year&&site.end<=e.year);
  const names=site.aliases.length?'相关名称有'+site.aliases.join('、')+'。':'';
  return {...site,city:site.name,historical:true,basis:basis+'。取传世地名的大致位置，标注时段用于选择底图。',
    info:site.now+'。'+names+'可在'+westRange(site)+'的地图中查看。',events};
}
function crossPlaces(query){
  if(!query||!reading.book.timeline)return '';
  return placeIndex.filter(p=>p.volume!==reading.book.volume&&p.terms.some(t=>t.includes(query)))
    .slice(0,12).map(p=>'<button data-href="'+p.href+'">'+p.name+'<small>'+p.title+' · '+p.modern+' ↗</small></button>').join('');
}

const picker=document.getElementById('volumePicker');
function navigateBook(href){
  if(reading.book.timeline&&!reading.book.journeys&&openVolumeLink(href))return;
  location.href=href;
}
picker.onchange=()=>navigateBook(picker.value);
window.addEventListener('pageshow',()=>{picker.value=reading.book.timeline&&!reading.book.journeys?reading.book.volume+'.html':picker.querySelector('[selected]').value});
