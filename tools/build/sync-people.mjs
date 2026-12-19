import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import time from '../../src/domain/period.js';
import {json} from './volume.mjs';

const args=process.argv.slice(2);
const root=args.find(a=>a!=='--check')||'../02-中国朝代时间线/data';
const books=['atlas',...json('volumes').filter(v=>['chronology','medieval'].includes(v.adapter)).map(v=>v.volume)];
const people={},activities=[],sources={};
for(const book of books){
  const d=JSON.parse(readFileSync(join(root,book+'.json'),'utf8').replace(/^\uFEFF/,''));
  function references(row){
    return row.sourceIds.map(id=>{
      const ref=d.sources.find(s=>s.id===id);
      assert(ref,book+' '+id);
      const key=book+'/'+id;
      sources[key]={title:ref.title,url:ref.url};
      return key;
    });
  }
  for(const p of d.people){
    const [name,...extra]=p.name.split(/[（）/]/).map(s=>s.trim()).filter(Boolean);
    const person=people[p.id]??={name,aliases:[],records:[]};
    assert.equal(person.name,name,p.id);
    person.aliases=[...new Set([...person.aliases,...extra])];
    person.records.push({book,role:p.role,summary:p.summary,sources:references(p)});
  }
  for(const a of d.activities){
    const entry=a.eventId&&d.events.find(e=>e.id===a.eventId);
    assert(people[a.personId]&&(!a.eventId||entry)&&(!a.yearFromEvent||entry),a.id);
    const axis=date=>typeof date==='object'&&date?time.toAxis(date):date;
    const year=axis(a.year);
    let reference;
    if(a.yearFromEvent){
      const ref=entry.yearRef;
      const date=entry.year??d.tenures.find(t=>t.id===ref.tenureId)?.chronology[ref.field];
      reference={title:entry.name,year:axis(date)};
      assert(reference.title&&Number.isInteger(reference.year),a.id);
    }
    activities.push({id:a.id,book,person:a.personId,sequence:a.sequence,kind:a.kind,label:a.label,text:a.text,
      year:year??null,approx:!!a.approx,entry:a.eventId,reference,polity:a.polityId||a.stateId,sources:references(a)});
  }
}
const file='data/people/people.json',content=JSON.stringify({people,activities,sources},null,2)+'\n';
if(args.includes('--check'))assert(readFileSync(file,'utf8').replaceAll('\r\n','\n')===content,'人物快照需要更新');
else writeFileSync(file,content);
console.log(Object.keys(people).length+' 个人物编号，'+activities.length+' 条履历');
