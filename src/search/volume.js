function westSearchTerms(id){
  const p=originById.get(id);
  return [p.name,p.city,...(reading.book.fiefs?.[id]||[]),id==='jin'?'晋国':null,...reading.book.variants.filter(c=>c.state===id).flatMap(c=>[c.city,c.name]),
    ...reading.book.rulers.filter(r=>r.stateId===id).map(r=>r.name)];
}
function westFound(item,query){
  modal.close();
  if(item.key)return select(item);
  const ruler=query&&reading.book.rulers.find(r=>r.stateId===item.id&&r.name===query);
  const variant=query&&reading.book.variants.find(r=>r.state===item.id&&(r.city===query||r.name===query));
  const start=reading.book.states.find(s=>s.id===item.id).start;
  const target=ruler?.start??(item.name===query&&reading.period.active.has(item.id)?reading.period.year:variant?.start)??((query===originById.get(item.id).city&&query!==item.city)?start:Math.min(reading.period.year,start));
  const year=viableYear(item.id,target);
  showYear(year,year===reading.period.year?reading.chapter?.key:null,item.id,{focus:true});
}
