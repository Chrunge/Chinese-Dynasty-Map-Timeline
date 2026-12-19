// The same entry points work on Pages and when the downloaded folder is opened locally.
const entryVolume=reading.book.volume;
const bookById=id=>volumes.find(v=>v.volume===id);
const pending=new Map();
let navigation=0;
function loadHalf(id,table,kind){
  if(table.has(id))return Promise.resolve();
  const file=id+'.'+kind+'.js';
  if(pending.has(file))return pending.get(file);
  const ready=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=file;
    script.onerror=script.onload=()=>{
      script.remove();
      if(table.has(id))resolve();
      else reject(Error('未能读取 '+file+'，请重试。'));
    };
    document.head.append(script);
  }).finally(()=>pending.delete(file));
  pending.set(file,ready);
  return ready;
}
function cancelNavigation(){
  navigation++;
  if(map.hasAttribute('aria-busy')){
    map.removeAttribute('aria-busy');
    $('status').textContent='';
  }
}
function saveLocation(hash,replace){
  const file=location.protocol==='file:';
  const path=file||entryVolume===reading.book.volume&&/\/(?:index.html)?$/.test(location.pathname)?'':reading.book.volume+'.html';
  const url=new URL((path?path+location.search:'')+hash+(file&&entryVolume!==reading.book.volume?'&volume='+reading.book.volume:''),location.href);
  if(url.href!==location.href)history[replace?'replaceState':'pushState'](null,'',url);
}
async function goYear(year,id,key,placeId,options={}){
  const book=volumeFor(volumes,year,id||reading.book.volume);
  if(!book)return false;
  if(!options.play)stop();
  if(!reading.period&&reading.book.volume!==book.volume)showYear(reading.book.start,null,null,{fromHash:true});
  cancelNavigation();
  const request=navigation;
  const name=book.volume;
  if(name!==reading.book.volume){
    map.setAttribute('aria-busy','true');
    $('status').textContent='正在打开'+book.title+'卷…';
    try{
      await Promise.all([loadHalf(name,books,'data'),loadHalf(name,territories,'territory')]);
    }catch(error){
      if(request===navigation){
        cancelNavigation();stop();picker.value=reading.book.volume+'.html';
        $('status').textContent=error.message;
        if(options.fromHash)saveLocation(currentHash(),true);
      }
      return false;
    }
    if(request!==navigation)return false;
    if(options.play&&!reading.clock){cancelNavigation();return false;}
    closeDetail();
    mountMap({...books.get(name),...territories.get(name)});
    mountBook();
  }
  if(modal.open)modal.close();
  showYear(year,key,placeId,options);
  if(options.person||options.library!=null)saveLocation(options.person?'#person='+encodeURIComponent(options.person):'#library='+encodeURIComponent(options.library),true);
  if(options.person)showPerson(options.person);
  else if(options.library!=null)openLibrary(options.library);
  return true;
}
function openRoute(book,hash,fromHash){
  const q=new URLSearchParams(hash.slice(1));
  const y=parseYear(q.get('year'),'BCE');
  const year=Number.isInteger(y)&&volumeFor(volumes,y)?y:book.start;
  goYear(year,book.volume,q.get('event'),q.get('place'),{
    fromHash,focus:q.has('place'),person:q.get('person'),library:q.get('library')
  });
}
function openVolumeLink(href){
  const url=new URL(href,location.href);
  const book=volumes.find(v=>new URL(v.volume+'.html',location.href).href===url.href.split(/[?#]/)[0]);
  if(!book)return false;
  openRoute(book,url.hash,false);
  return true;
}
function readWest(){
  const q=new URLSearchParams(location.hash.slice(1));
  const page=location.pathname.split('/').pop().replace(/\.html$/,'');
  const book=bookById(q.get('volume'))||bookById(page)||bookById(entryVolume);
  openRoute(book,location.hash,true);
}
document.addEventListener('click',event=>{
  const a=event.target.closest('a[href]');
  if(!a||a.target||event.defaultPrevented||event.ctrlKey||event.shiftKey||event.altKey||event.metaKey||event.button)return;
  if(openVolumeLink(a.href))event.preventDefault();
});
// popstate also covers history entries with the same hash on different paths.
let restored;
addEventListener('popstate',()=>{restored=location.href;readWest()});
addEventListener('hashchange',()=>{
  if(restored!==location.href)readWest();
  restored=null;
});
