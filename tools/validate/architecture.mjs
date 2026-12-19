import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Script} from 'node:vm';
import {pages,scriptPlan,scriptsFor} from '../build/scripts.mjs';

const read=path=>readFileSync(path,'utf8');
const browser=/\b(document|window|fetch|localStorage|history(?!\/)|location|navigator|requestAnimationFrame)\b|\$\(/;
export function validateSource(name,source){
  const code=source.replace(/^\s*\/\/.*$/gm,'');
  const layer=name.split('/')[0];
  if(['domain','state','repository'].includes(layer)){
    assert.doesNotMatch(code,/\b(readerHost|showYear|goYear|redraw|dialog|paintPeriod|reading|refreshPolities)\b/,name);
    assert.doesNotMatch(code,/(?:from\s*|require\(|import\()['"][^'"]*(reader|app|map|timeline|topics|search)\//,name);
    if(name!=='repository/scripts')assert.doesNotMatch(code,browser,name);
  }
  if(layer==='domain'||layer==='state'){
    assert.doesNotMatch(code,/\b(repository|loadScript|loadPack|registerPack|globalThis|store)\b|node:fs/,name);
  }
  if(layer!=='repository'){
    assert.doesNotMatch(code,/\b(loadScript|registerPack|packs|bookTable|territoryTable)\b|createElement\(['"]script['"]/,name);
  }
  if(layer==='map'||layer==='timeline'){
    assert.doesNotMatch(code,/\b(repository|store|atlas|goYear|showYear|readWest|westPeriod|openDomains|currentSite|layoutStops|colorFiefs|refreshPolities)\b|reading\.book\.(west|journeys)/,name);
  }
}
export function validateArchitecture(){
  const sources=readdirSync('src',{recursive:true}).filter(p=>p.endsWith('.js'))
    .map(f=>f.replaceAll('\\','/').slice(0,-3)).sort();
  const active=new Set();
  for(const page of pages){
    const plan=scriptPlan(page);
    assert.equal(plan.length,new Set(plan).size,page+' 重复加载脚本');
    for(const name of plan)active.add(name);
    const js=scriptsFor(page,read);
    assert.equal(js.match(/readerHost\.mount\(/g)?.length,1,page+' 需要一个阅读器入口');
    new Script("'use strict';\n"+js,{filename:page+'.js'});
  }
  assert.deepEqual([...active].sort(),sources,'页面脚本清单与源码目录不一致');
  for(const name of sources)validateSource(name,read('src/'+name+'.js'));
}
