import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const json=path=>JSON.parse(readFileSync('data/'+path+'.json','utf8'));
const kinds=['文献记载','学术推定','地望有异','后世传说'];
function readingPeriods({domains,start,last,places,states,royals,rulers,areas,variants,west,outposts,zones,title,overrides}){
  return {domains,start,last,places,states,royals,rulers,areas,variants,west,outposts,title,overrides,
    zones:west?zones:undefined,events:[],sites:[]};
}

export function journeyAtlas(periods,geo,landscape){
  const list=Object.values(periods);
  const {sources,sites}=json('journeys');
  const supplement=json('topic-atlas');
  for(const [pool,added] of [[sources,supplement.sources],[sites,supplement.sites]]){
    for(const [key,value] of Object.entries(added)){
      assert(!Object.hasOwn(pool,key),'重复专题资料 '+key);
      pool[key]=value;
    }
  }
  const {categories,files}=json('topics/index');
  const topics=[];
  const available=new Set(json('volumes').map(v=>v.volume));
  for(const id of files){
    assert(/^[a-zA-Z][a-zA-Z0-9-]*$/.test(id),id);
    const t=json('topics/'+id);
    assert.equal(t.id,id);
    assert(t.steps.every(s=>available.has(s.volume)),id+' 分卷错误');
    // Tests and previews can provide only the earlier volumes.
    if(list.length<available.size&&t.steps.some(s=>!periods[s.volume]&&(s.event||!list.some(v=>v.start>=s.year&&s.year>=v.last))))continue;
    if(t.map){
      assert.equal(t.map,'eurasia');
      t.basemap=json(t.map);
    }
    for(const other of t.related||[])assert(other!==id&&files.includes(other),id+' 对读 '+other);
    for(const s of t.steps){
      if(!periods[s.volume]&&!s.event)s.volume=list.findLast(v=>v.start>=s.year&&s.year>=v.last)?.volume;
      const v=periods[s.volume];
      assert(v,id+' 分卷');
      const e=s.event&&v.events.find(r=>r.key===s.event);
      if(s.event)assert(e,id+' 史事 '+s.event);
      if(e){
        s.year??=e.year;s.heading??=e.title;s.story??=e.paragraphs[0];s.site??=e.site;
        s.date??=e.date?.label;
        s.people=[...new Set([...(s.people||[]),...(e.people||[])])];
        s.eventId=e.eventId;
      }
      const p=v.register?.find(r=>r.id===s.site);
      if(p){
        assert(p.start>=s.year&&p.end<=s.year,id+' 地名超出年代 '+s.site);
        const old=sites[s.site];
        if(old)assert(old.name===p.name&&old.modern===p.modern&&old.xy.join()===p.xy.join(),s.site);
        sites[s.site]={name:p.name,xy:p.xy,modern:p.modern,now:p.now,aliases:p.aliases};
      }
      const ref=v.sources.find(r=>r.id===s.source);
      if(ref){
        assert(ref.url?.startsWith('https://'),id+' 无效史源 '+s.source);
        const path=ref.url.replace('https://zh.wikisource.org/zh-hans/','');
        if(sources[s.source])assert.equal(sources[s.source][1],path,s.source);
        sources[s.source]=[ref.title,path];
      }
      assert(kinds.includes(s.kind)&&sites[s.site]&&Object.hasOwn(sources,s.source),id+' '+s.heading+' '+s.source);
      s.evidence={time:s.approx?'约年':s.date||'年',place:s.kind==='地望有异'?'有异说':'近似位置',presence:'未单独核实',...s.evidence};
      assert(['未单独核实','文献记载','推定','未到场'].includes(s.evidence.presence),id+' 到场依据');
    }
    t.sources=[...new Set(t.steps.map(s=>s.source))];
    t.links=compilePaths(t);
    topics.push(t);
  }
  const cities=new Set(geo.cities.map(c=>c[0]));
  const usedSites=new Set(topics.flatMap(t=>t.steps.map(s=>s.site)));
  for(const [id,p] of Object.entries(sites)){
    if(!usedSites.has(id)&&Object.hasOwn(supplement.sites,id)){delete sites[id];continue}
    assert(cities.has(p.modern),p.modern);
    assert(p.xy.length===2&&p.xy.every(Number.isFinite)&&p.xy[0]>0&&p.xy[0]<145&&p.xy[1]>1&&p.xy[1]<60,id);
  }
  assert.equal(topics.length,new Set(topics.map(t=>t.id)).size);
  for(const t of topics){
    for(const id of t.related||[]){
      const other=topics.find(x=>x.id===id);
      if(other&&!(other.related??=[]).includes(t.id))other.related.push(t.id);
    }
    assert(t.categories?.length&&t.categories.every(c=>categories.includes(c)),t.id);
    assert(t.steps.length>1&&t.sources.every(n=>sources[n]),t.id);
    for(const [i,s] of t.steps.entries()){
      assert(periods[s.volume],t.id+' 分卷');
      const period=periods[s.volume];
      assert(sites[s.site]&&s.actor&&s.story&&s.heading&&t.sources.includes(s.source),t.id+' #'+(i+1));
      assert(Number.isInteger(s.year)&&s.year>=period.last&&s.year<=period.start&&(!i||s.year<=t.steps[i-1].year),t.id+' '+s.year);
      assert(t.basemap||sites[s.site].xy[0]>34,t.id+' 超出底图');
      if(s.event)assert(period.events.some(e=>e.key===s.event&&e.year===s.year),s.event);
      assert(kinds.includes(s.kind));
    }
    t.volumes=[...new Set(t.steps.map(s=>s.volume))];
    for(const [a,b,k] of t.links){
      assert([a,b,k].every(Number.isInteger)&&a>=1&&a<b&&b<=t.steps.length&&t.tracks[k],t.id);
      assert.notEqual(t.steps[a-1].site,t.steps[b-1].site);
    }
  }
  const used=list.filter(v=>topics.some(t=>t.volumes.includes(v.volume)));
  const places=[...new Map(used.flatMap(v=>v.places).map(p=>[p.id,p])).values()];
  const extras=landscape.scenes.map(([id,title])=>({title,url:'chengpu.html#chapter=chengpu&scene='+id}));
  return {timeline:true,volume:'journeys',journeys:true,title:'历史专题',topics,sites,sources,categories,extras,
    periods:Object.fromEntries(used.map(v=>[v.volume,readingPeriods(v)])),
    events:[],places,zones:Object.assign({},...used.map(v=>v.zones)),geo:used[0].geo,rivers:used[0].rivers};
}

export function compilePaths(t){
  const seen=new Set();
  return t.paths.map(({from,to,track,type,certainty,sources,via})=>{
    if(via)assert(type!=='association'&&via.length&&via.every(([name,x,y])=>
      typeof name==='string'&&name&&Number.isFinite(x)&&Number.isFinite(y)&&
      x>(t.map?0:34)&&x<145&&y>1&&y<60),t.id+' 途经地');
    const key=[from,to,track].join('/');
    assert(!seen.has(key)&&[from,to,track].every(Number.isInteger)&&from>=1&&from<to&&to<=t.steps.length&&t.tracks[track],t.id+' 无效路线 '+key);
    seen.add(key);
    assert(['journey','military','association'].includes(type),t.id+' 关系类型');
    assert(type==='association'?certainty==='context':['inferred','documented'].includes(certainty),t.id+' 路线依据');
    assert(sources?.length&&sources.every(id=>t.sources.includes(id)),t.id+' 路线出处');
    assert.notEqual(t.steps[from-1].site,t.steps[to-1].site,t.id+' 同址');
    return [from,to,track];
  });
}
