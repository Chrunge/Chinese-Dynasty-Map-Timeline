// A document owns one reader. The map forwards actions through this interface.
function createReaderHost(state){
  let adapter;
  const host={
    get hasLegend(){return state.book.timeline&&!state.book.journeys},
    get hasStops(){return !!state.book.journeys},
    get dated(){return !!state.book.timeline},
    get ready(){return !!adapter&&(!host.hasStops||!!state.route)},
    get water(){return waterProfile(state.book.volume)},
    get data(){return state.book},
    get city(){return referenceCity(state)},
    get selected(){return adapter.site?.()||state.place||state.chapter},
    scale:record=>labelScale(state.book,record),
    year:(...args)=>adapter.year(...args),
    navigate:(...args)=>adapter.navigate(...args),
    band:(...args)=>adapter.band(...args),
    select:item=>adapter.select(item),
    stop:()=>adapter.stop?.(),
    inspect:item=>adapter.inspect?.(item),
    layout:(...args)=>adapter.layout?.(...args),
    refresh:()=>adapter.refresh?.(),
    resizeLegend:()=>adapter.resizeLegend?.(),
    mount(view){
      if(adapter)throw Error('阅读器已启动');
      adapter=view;
      if(view.stop){
        for(const node of [map,document.querySelector('header'),$('reader')]){
          node.addEventListener('pointerdown',host.stop);
          node.addEventListener('keydown',host.stop);
        }
        map.addEventListener('wheel',host.stop);
        document.addEventListener('visibilitychange',()=>{if(document.hidden)host.stop()});
      }
      // A history traversal may deliver both events. Restore just once.
      let restored;
      if(view.paths)addEventListener('popstate',()=>{restored=location.href;view.read()});
      addEventListener('hashchange',()=>{
        if(restored!==location.href)view.read();
        restored=null;
      });
      view.start?.();
      view.read();
    }
  };
  return Object.freeze(host);
}
const readerHost=createReaderHost(reading);
