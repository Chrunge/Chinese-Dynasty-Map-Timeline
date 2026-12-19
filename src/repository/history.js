// Pure repository. The browser supplies the classic-script transport for file://.
function createHistoryRepository({load,packs,bookTable,territoryTable,directory}){
  const databases=new Set(['territories','polities','people','events','topics','places','sources']);
  const inFlight=new Map(),indices=new Map();
  function request(file,table,key){
    if(table.has(key))return Promise.resolve(table.get(key));
    if(!inFlight.has(file)){
      const promise=Promise.resolve().then(()=>load(file)).then(()=>{
        if(!table.has(key))throw Error('没有读到 '+file+'，请检查资料包。');
        return table.get(key);
      }).finally(()=>inFlight.delete(file));
      inFlight.set(file,promise);
    }
    return inFlight.get(file);
  }
  async function volume(id){
    if(!directory.some(v=>v.volume===id))throw Error('未知分卷 '+id);
    const [book,land]=await Promise.all([request(id+'.data.js',bookTable,id),
      request(id+'.territory.js',territoryTable,id)]);
    if(book.volume!==id)throw Error('分卷编号不匹配');
    return {...book,...land};
  }
  async function pack(id){
    if(!/^[a-zA-Z0-9-]+$/.test(id)||id.startsWith('db-'))throw Error('无效资料编号');
    return request('packs/'+id+'.js',packs,id);
  }
  async function collection(kind){
    if(!databases.has(kind))throw Error('未知资料库 '+kind);
    if(!indices.has(kind)){
      const rows=await request('history/'+kind+'.js',packs,'db-'+kind);
      if(!indices.has(kind))indices.set(kind,new Map(rows.map(r=>[r.id,r])));
    }
    return indices.get(kind);
  }
  async function get(kind,id){return (await collection(kind)).get(id)}
  async function search(kind,query){
    return [...(await collection(kind)).values()].filter(r=>[r.id,r.title,...(r.aliases||[])].some(t=>t.includes(query)));
  }
  async function related(kind,id,target){
    const row=await get(kind,id);
    return Promise.all((row?.links||[]).filter(([k])=>!target||k===target).map(([k,key])=>get(k,key)));
  }
  return Object.freeze({volume,pack,get,search,related,loaded:()=>[...packs.keys()],peek:id=>packs.get(id)});
}
if(typeof module!=='undefined')module.exports={createHistoryRepository};
