// Historical conventions feed the same renderer on the volume and topic pages.
const reference={taoqiu:'菏泽',chengpu:'菏泽',jiantu:'新乡',wen:'焦作',jin:'临汾',chu:'荆州',qin:'宝鸡',qi:'淄博',zhou:'洛阳',lu:'济宁',song:'商丘',wei:'安阳',cao:'菏泽',zheng:'郑州',chen:'周口',cai:'驻马店',xu:'许昌',ju:'日照',zhu:'济宁',yan:'北京',wu:'无锡',yue:'绍兴'};
function referenceCity({book,chapter,place,route,index}){
  if(book.journeys)return route&&book.sites[route.steps[index].site].modern;
  if(book.timeline)return (place||chapter)?.modern;
  return reference[place?.id||chapter.key];
}
function homeFrame({volume,home}){
  if(volume==='three-kingdoms')return [110.5,31.1,7200,6300];
  if(home)return home;
  if(volume==='war')return [113.46,35.52,3950,3220];
  if(volume)return [112.98,34.9,3050,2520];
}
function waterProfile(volume){
  const modernBase=['yuan','ming','qing'].includes(volume);
  return {modernBase,coasts:!modernBase,wetlands:!modernBase,streams:!modernBase,modernWater:true};
}
function fiefRelation(book,year,id){
  if(id==='qin'&&year===770)return ['异姓','嬴姓 · 秦襄公','护送平王东迁后，秦由附庸列为诸侯。'];
  return book.fiefs[id];
}
function labelScale(book,p){
  const large=book.timeline?(book.west?p.id==='zhou':p.lands?.length>=3):['qin','jin','qi','chu'].includes(p.id);
  return large?1:['xu','zhu','ju','cao'].includes(p.id) ? .61 : .75;
}
function associationPoints({book,chapter,place,period}){
  if(!book.west||place||!chapter)return [];
  const start=chapter.key==='e9'?[108.76,34.18]:period.active.get('zhou')?.xy;
  if(!start||Math.hypot(start[0]-chapter.xy[0],start[1]-chapter.xy[1])<=1.2)return [];
  return [start,chapter.xy];
}
function periodModel(book,period,origins){
  const table=book.domains;
  const domains=(table?.entries||[]).filter(r=>r.start>=period.year&&r.end<=period.year&&(!r.state||period.active.has(r.state)));
  const regions=new Map();
  for(const [id,original] of origins){
    const active=period.active.get(id),record=active||original;
    const zone=active&&book.west&&(record.zone||book.zones[id]);
    const polygons=zone?[zone]:[];
    for(const land of active?.lands||[])polygons.push(land.points);
    const mapped=domains.find(r=>r.state===id&&r.kind==='map'&&r.label);
    regions.set(id,{record,visible:!!active,polygons,label:mapped?.label||record.label,scale:labelScale(book,record)});
  }
  const entries=domains.map(record=>({
    record,shapes:record.areas.map(key=>table.regions[key]),color:period.active.get(record.state)?.color
  }));
  return {table,entries,regions};
}
if(typeof module!=='undefined')module.exports={homeFrame,waterProfile,periodModel,associationPoints,fiefRelation,referenceCity,labelScale};
