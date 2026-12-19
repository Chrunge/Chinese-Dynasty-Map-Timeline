// Start and end are inclusive axis coordinates. A year-end map normally stops
// one year before the final year shown in the succession table.
export const windows=[
  ['zhou','jin',1042,349,1042,377,'前376年三家分晋余地，年表另录宗室至前349年的说法。'],
  ['yuan','zhang-zhou',-1353,-1366,-1352,-1365,'地图从1353年张士诚起兵画起，1354年在高邮称王。'],
  ['ming','northern-yuan',-1367,-1634,-1367,-1386,'1388年后，年表还列瓦剌与鞑靼，地图只按史事定位。'],
  ['ming','southern-ming',-1643,-1682,-1643,-1660,'年表合列明郑至1683年，地图单列郑氏。'],
  ['qing','southern-ming',-1643,-1682,-1643,-1660,'年表合列明郑至1683年，地图单列郑氏。'],
  ['qing','dzungar',-1670,-1756,-1634,-1753,'地图从1635年准噶尔部活动画至清军进入伊犁前，年表按汗位列至1757年。']
];

// At the end of these volumes the state continues, or the final year in
// the source is the last year of rule rather than the year of replacement.
const inclusive=new Set([
  'zhou/qin','wei-jin-nan-bei/western-wei','five-dynasties/later-han',
  'five-dynasties/liao','five-dynasties/northern-song','liao-jin-song/mongol-yuan',
  'yuan/ming-xia','yuan/ming','ming/daxi','ming/later-jin-qing'
]);
export const mapEnd=(key,b,p)=>Math.max(b.last,p.end+(inclusive.has(key+'/'+p.id)?0:1));
export const exceptionFor=(book,id)=>windows.find(x=>x[0]===book&&x[1]===id);
