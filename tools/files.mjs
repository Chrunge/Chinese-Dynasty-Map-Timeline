import {readFileSync} from 'node:fs';

// Only catalogue entries and named topics are addressable. Paths are relative to the project.
const paths=new Map(Object.entries({
  'polities/identities':'data/polities/identities.json',
  'atlas':'data/topics/atlas.json',
  'chapters':'data/events/chapters.json',
  'coast':'data/geography/coast.json',
  'domains':'data/territories/domains.json',
  'east-events':'data/events/east-events.json',
  'east-lands':'data/territories/east-lands.json',
  'east-timeline':'data/events/snapshots/east-timeline.json',
  'eurasia':'data/geography/eurasia.json',
  'events':'data/events/events.json',
  'five-dynasties-timeline':'data/events/snapshots/five-dynasties-timeline.json',
  'five-dynasties':'data/events/five-dynasties.json',
  'frontiers':'data/territories/frontiers.json',
  'gazetteer':'data/places/gazetteer.json',
  'geography':'data/geography/geography.json',
  'historical-sources':'data/sources/historical-sources.json',
  'hydrology':'data/geography/hydrology.json',
  'identities':'data/people/identities.json',
  'journeys':'data/topics/journeys.json',
  'landscape':'data/geography/landscape.json',
  'liao-jin-song-timeline':'data/events/snapshots/liao-jin-song-timeline.json',
  'liao-jin-song':'data/events/liao-jin-song.json',
  'locations':'data/places/locations.json',
  'medieval-lands':'data/territories/medieval-lands.json',
  'medieval-modern':'data/places/medieval-modern.json',
  'medieval-places':'data/places/medieval-places.json',
  'medieval-references':'data/sources/medieval-references.json',
  'medieval-states':'data/polities/medieval-states.json',
  'ming-timeline':'data/events/snapshots/ming-timeline.json',
  'ming':'data/events/ming.json',
  'people':'data/people/people.json',
  'qin-han-events':'data/events/qin-han-events.json',
  'qin-han-lands':'data/territories/qin-han-lands.json',
  'qin-han-timeline':'data/events/snapshots/qin-han-timeline.json',
  'qin-han':'data/polities/qin-han.json',
  'qing-timeline':'data/events/snapshots/qing-timeline.json',
  'qing':'data/events/qing.json',
  'sui-tang-timeline':'data/events/snapshots/sui-tang-timeline.json',
  'sui-tang':'data/events/sui-tang.json',
  'three-kingdoms-timeline':'data/events/snapshots/three-kingdoms-timeline.json',
  'three-kingdoms':'data/events/three-kingdoms.json',
  'topic-atlas':'data/topics/topic-atlas.json',
  'volumes':'data/polities/volumes.json',
  'wei-jin-nan-bei-timeline':'data/events/snapshots/wei-jin-nan-bei-timeline.json',
  'wei-jin-nan-bei':'data/events/wei-jin-nan-bei.json',
  'west-fiefs':'data/territories/west-fiefs.json',
  'west-timeline':'data/events/snapshots/west-timeline.json',
  'west':'data/polities/west.json',
  'yuan-timeline':'data/events/snapshots/yuan-timeline.json',
  'yuan':'data/events/yuan.json'
}));
export function sourcePath(id){
  if(paths.has(id))return paths.get(id);
  if(/^topics\/[a-zA-Z0-9-]+$/.test(id))return 'data/'+id+'.json';
  throw Error('资料编号未登记 '+id);
}
export const json=id=>JSON.parse(readFileSync(sourcePath(id),'utf8'));
