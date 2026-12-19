const packs=new Map();
function registerPack(id,value){packs.set(id,value)}
function loadScript(file){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=file;
    script.onload=()=>{script.remove();resolve()};
    script.onerror=()=>{script.remove();reject(Error('未能读取 '+file+'，请重试。'))};
    document.head.append(script);
  });
}
const repository=createHistoryRepository({
  load:loadScript,packs,directory:volumes,
  bookTable:globalThis.books||new Map(),territoryTable:globalThis.territories||new Map()
});
