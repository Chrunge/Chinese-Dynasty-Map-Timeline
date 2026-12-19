// Classic scripts work under file://. Give the calculation, storage and rendering
// modules private scopes and export only the operations used by the application.
const common=['shared/dom','domain/period','domain/selection','domain/cartography','state/store',
  'repository/history','repository/scripts','map/geometry','app/session','app/navigation','app/reader-host',
  'map/domains','map/basemap','map/labels','map/renderer','map/gestures',
  'reader/domains','search/records','search/library','reader/dialogs'];
const readers={
  routes:['topics/catalog','topics/stops','topics/routes'],
  chengpu:['topics/chengpu'],
  timeline:['app/routing','reader/territory','domain/sequence','timeline/axis','reader/events',
    'reader/workspace','timeline/sections','app/playback','search/volume','reader/detail','app/controller']
};
export const pages=Object.keys(readers);
export function scriptPlan(page){return [...common,...readers[page]]}
const modules=[
  [['domain/period','domain/selection','domain/cartography'],
    'parseYear,yearLabel,westYear,westRange,yearParam,volumeFor,westPeriod,chooseYear,referenceCity,homeFrame,waterProfile,fiefRelation,labelScale,associationPoints,periodModel'],
  [['domain/sequence'],'createSequence'],
  [['state/store'],'createReadingStore'],
  [['repository/history','repository/scripts'],'repository,registerPack'],
  [['map/geometry'],'project,clamp,curve,camera,scaleBar'],
  [['map/domains','map/basemap','map/labels','map/renderer','map/gestures'],
    'map,places,cities,addLabel,mountMap,paintPeriod,waterDefaults,pairedCity,setMode,locateCity,comparePair,redraw,layerAvailable,refresh,focusOn,domainKinds,fitDomains,useContinentalMap,mapLayers']
];
export function scriptsFor(page,read){
  const source=name=>'// src/'+name+'.js\n'+read('src/'+name+'.js');
  const parts=scriptPlan(page),output=[];
  for(let i=0;i<parts.length;){
    const group=modules.find(([names])=>names[0]===parts[i]);
    if(!group){output.push(source(parts[i++]));continue}
    const [names,exposed]=group;
    if(names.some((name,n)=>name!==parts[i+n]))throw Error('脚本分组顺序不匹配 '+names[0]);
    output.push('const {'+exposed+'}=(()=>{',...names.map(source),'return {'+exposed+'};})();');
    i+=names.length;
  }
  return output.join('\n');
}
