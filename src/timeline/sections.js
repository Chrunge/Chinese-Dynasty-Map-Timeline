const indexOfYear=y=>reading.book.start-y;
let span,sections,directoryLabel,originById,marks;
const percent=y=>100*indexOfYear(y)/span+'%';
function mountSections(){
  $('year').max=span;
  $('year').oninput=()=>showYear(reading.book.start-Number($('year').value),null,reading.place?.id,{replace:true});
  for(const year of reading.book.scale){
    const b=document.createElement('button');
    b.textContent=yearLabel(year);b.style.left=percent(year);
    b.onclick=()=>showYear(year);
    $('scaleYears').append(b);
  }
  for(const year of new Set(reading.book.events.map(e=>e.year))){
    const tick=document.createElement('i');tick.style.left=percent(year);tick.title=westYear(year);$('ticks').append(tick);
  }
  for(const [i,r] of sections.entries()){
    const btn=document.createElement('button');
    btn.textContent=r.name.replace(/^周/,'').replace('行政','');
    btn.dataset.index=i;
    btn.title=r.name+' · '+westRange(r);
    btn.setAttribute('aria-label',btn.title);
    btn.onclick=()=>showYear(r.start);
    $('reigns').append(btn);
  }
}
function showDate(year){
  const kings=reading.period.kings.map(r=>r.name).join('、');
  $('year').value=indexOfYear(year);
  $('year').setAttribute('aria-valuetext',westYear(year)+' '+kings);
  $('track').style.setProperty('--pos',percent(year));
  $('yearReadout').value=westYear(year);
  $('date').querySelector('strong').textContent=(reading.chapter?.original?.approx&&year<=841?'约':'')+westYear(year);
  $('date').querySelector('span').textContent=kings;
  $('date').querySelector('span').title=kings;
  updateControls();drawAxis(true);
  for(const btn of $('reigns').children){
    const section=sections[+btn.dataset.index];
    const active=year<=section.start&&year>=section.end;
    btn.classList.toggle('current',active);
    btn.setAttribute('aria-current',String(active));
  }
}
