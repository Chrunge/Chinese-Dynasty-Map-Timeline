import {sharedView} from './foundation.mjs';
import {readFileSync} from 'node:fs';

// Only catalogue entries and named topics are addressable. Paths are relative to the project.
const paths=new Map(Object.entries({
  'atlas':'data/topics/atlas.json',
  'chapters':'data/events/chapters.json',
  'coast':'data/geography/coast.json',
  'domains':'data/territories/domains.json',
  'east-events':'data/events/east-events.json',
  'east-lands':'data/territories/east-lands.json',
  'eurasia':'data/geography/eurasia.json',
  'five-dynasties':'data/events/five-dynasties.json',
  'frontiers':'data/territories/frontiers.json',
  'geography':'data/geography/geography.json',
  'hydrology':'data/geography/hydrology.json',
  'journeys':'data/topics/journeys.json',
  'landscape':'data/geography/landscape.json',
  'liao-jin-song':'data/events/liao-jin-song.json',
  'medieval-lands':'data/territories/medieval-lands.json',
  'medieval-states':'data/polities/medieval-states.json',
  'ming':'data/events/ming.json',
  'qin-han-events':'data/events/qin-han-events.json',
  'qin-han-lands':'data/territories/qin-han-lands.json',
  'qin-han':'data/polities/qin-han.json',
  'qing':'data/events/qing.json',
  'sui-tang':'data/events/sui-tang.json',
  'three-kingdoms':'data/events/three-kingdoms.json',
  'topic-atlas':'data/topics/topic-atlas.json',
  'volumes':'data/polities/volumes.json',
  'wei-jin-nan-bei':'data/events/wei-jin-nan-bei.json',
  'west-fiefs':'data/territories/west-fiefs.json',
  'west':'data/polities/west.json',
  'yuan':'data/events/yuan.json'
}));
export function sourcePath(id){
  if(paths.has(id))return paths.get(id);
  if(/^topics\/[a-zA-Z0-9-]+$/.test(id))return 'data/'+id+'.json';
  throw Error('资料编号未登记 '+id);
}
export const json=id=>sharedView(id)??JSON.parse(readFileSync(sourcePath(id),'utf8'));
