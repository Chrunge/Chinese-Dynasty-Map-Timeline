function chooseYear(book,year,eventKey,placeId,resolvePlace){
  const period=westPeriod(book,year);
  const chapter=period.events.find(e=>e.key===eventKey)||period.events[0]||null;
  const site=book.register?.find(g=>g.id===placeId&&year<=g.start&&year>=g.end);
  const place=period.active.get(placeId)||(site?resolvePlace(site):null);
  return {period,chapter,place,targetCity:null};
}
