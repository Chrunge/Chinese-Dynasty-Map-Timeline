import assert from 'node:assert/strict';
import time from '../../src/domain/period.js';

// Partial dates retain their precision. A missing month/day is never displayed as 1.
export function parseStamp(value){
  const m=/^(前)?([1-9]\d{0,3})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  assert(m,'日期格式 '+value);
  const [,bc,y,month,day]=m,year=+y;
  if(month)assert(+month>=1&&+month<=12,value);
  const astronomical=bc?1-year:year;
  const leap=astronomical%4===0&&(astronomical%100!==0||astronomical%400===0);
  if(day)assert(+day>0&&+day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1],value);
  const axis=time.toAxis({year,era:bc?'BCE':'CE'});
  return {axis,precision:day?'day':month?'month':'year',order:-axis*10000+(+month||0)*100+(+day||0),
    label:(bc?'前':'')+year+'年'+(month?+month+'月':'')+(day?+day+'日':'')};
}
export function interval(date,year){
  assert.equal(date.calendar,'gregorian','精确日期须注明公历，旧历原文保留在叙述中');
  const from=parseStamp(date.from),to=date.to&&parseStamp(date.to);
  assert.equal(from.axis,year,'日期与分卷年份不符');
  // A partial end date includes its whole month or year.
  const upper={day:0,month:31,year:1231};
  assert(!to||from.order<=to.order+upper[to.precision],'倒置的日期区间');
  return {...date,order:from.order,label:(date.approx?'约':'')+from.label+(to?'至'+to.label:'')};
}
export function orderEvents(events){
  // Preserve editorial positions for entries whose date within the year is unknown.
  const slots=new Map();
  events.forEach((e,i)=>{
    if(!e.date)return;
    if(!slots.has(e.year))slots.set(e.year,[]);
    slots.get(e.year).push(i);
  });
  for(const indices of slots.values()){
    const sorted=indices.map(i=>events[i]).sort((a,b)=>a.date.order-b.date.order);
    indices.forEach((at,i)=>events[at]=sorted[i]);
  }
}
