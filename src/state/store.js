// One state owner per open document. Camera gestures do not dispatch a year change.
function createReadingStore(book,view){
  const layers={domains:true,coasts:true,wetlands:true,modernWater:true,areas:true,relief:true,
    streams:true,nations:true,cities:true,sites:true,land:true,borders:true,modernCities:true};
  const current=Object.seal({
    book,view,layers,hiddenPolities:new Set(),accent:null,solo:null,mode:'ancient',
    targetCity:null,period:null,chapter:book.events[book.timeline?0:1]||null,place:null,
    route:null,index:0,scene:null,clock:null,playing:null
  });
  const listeners=new Map();
  function on(type,fn){
    if(!listeners.has(type))listeners.set(type,new Set());
    const list=listeners.get(type);
    list.add(fn);
    return ()=>list.delete(fn);
  }
  function commit(type,patch,meta={}){
    if(!Object.keys(patch).every(k=>Object.hasOwn(current,k)))throw Error('未知阅读状态');
    if(type==='year'&&(!patch.period||patch.chapter&&!patch.period.events.includes(patch.chapter)))
      throw Error('年份与事件不一致');
    if(type==='step'&&(!patch.route?.steps[patch.index]||patch.route.steps[patch.index].year!==patch.period?.year))
      throw Error('站次与纪年不一致');
    Object.assign(current,patch);
    for(const fn of listeners.get(type)||[])fn(current,meta);
  }
  function switchBook(book,view){
    current.hiddenPolities.clear();
    commit('volume',{book,view,period:null,place:null,chapter:null,targetCity:null,accent:null,solo:null});
  }
  return Object.freeze({current,on,commit,switchBook});
}
if(typeof module!=='undefined')module.exports={createReadingStore};
