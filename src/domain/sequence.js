// Group parallel accounts before computing the next step.
function createSequence(volumes,volumeFor){
  const eventsById=new Map();
  for(const {events,volume} of volumes){
    for(const [year,key,id] of events){
      if(!eventsById.has(id))eventsById.set(id,[]);
      eventsById.get(id).push({year,key,id,volume});
    }
  }
  const chronology=[...eventsById.values()].sort((a,b)=>b[0].year-a[0].year);
  function target({book,period,chapter},dir,annual=false){
    if(annual){
      const year=period.year-dir;
      return volumeFor(volumes,year,book.volume)&&{year};
    }
    const index=chapter?chronology.findIndex(group=>group.some(e=>e.volume===book.volume&&e.key===chapter.key)):-1;
    const group=index>=0?chronology[index+dir]:dir===1?chronology.find(g=>g[0].year<period.year):chronology.findLast(g=>g[0].year>period.year);
    return group?.find(e=>e.volume===book.volume)||group?.[0];
  }
  return {chronology,target};
}
if(typeof module!=='undefined')module.exports={createSequence};
