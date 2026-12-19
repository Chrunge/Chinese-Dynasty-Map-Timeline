import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
mkdirSync('.validation',{recursive:true});
const b=await chromium.launch({channel:'chrome'});
const p=await b.newPage({viewport:{width:1440,height:900}});
p.setDefaultTimeout(5000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
const loc=s=>p.locator(s);
const click=s=>loc(s).click();
async function open(volume,year){
  await p.goto(pathToFileURL(process.cwd()+'/dist/'+volume+'.html').href+'#year='+year);
  if(await loc('#detailPane').isHidden())await click('#readYear');
  await loc('h1').waitFor();
  await p.waitForTimeout(240);
}
try{
 const button='#legend [data-layer=domains]';
 await open('three-kingdoms','CE238');
 await click('#domainOverview');
 await p.waitForTimeout(380);
 await p.screenshot({path:'.validation/dom238.png'});
 assert.equal(await p.evaluate(()=>domainRows.filter(r=>r.record.kind==='map').length),3);
 await click('#layers');await click(button);await loc('.domainLabel:visible').first().waitFor({state:'hidden'});
 assert.equal(await loc('.domainLabel:visible').count(),0);
 assert.equal(await loc(button).getAttribute('aria-pressed'),'false');
 await click(button);
 await click('[data-mode=modern]');assert(!await loc(button).isVisible());
 await click('[data-mode=ancient]');await click('#close');
 await click('#domainDetails');await loc('.domainNote a').first().waitFor();
 await click('#close');await click('#closeDetail');
 await click('#territory');await click('#content .domainMore');await click('.domainNote:first-of-type button');
 await open('three-kingdoms','CE239');
 assert.equal(await p.evaluate(()=>domainRows.some(r=>r.record.kind==='map')),false);
 await open('three-kingdoms','CE238');
 assert.equal(await p.evaluate(()=>domainRows.filter(r=>r.record.kind==='map').length),3);
 for(const [volume,year] of [['war','295'],['qin-han','60'],['qin-han','CE180'],['wei-jin-nan-bei','CE280'],['sui-tang','CE742'],['liao-jin-song','CE1070'],['ming','CE1420'],['qing','CE1820']]){
  await open(volume,year);
  await click('#domainOverview');
  await p.waitForTimeout(330);
  await p.screenshot({path:'.validation/dom'+year+'.png'});
  await click('#layers');assert(await loc(button).isVisible());await click('#close');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(year==='295')assert.equal(await p.evaluate(()=>domainRows.filter(r=>r.record.kind==='map').length),9);
  if(year==='CE1820'){
    await loc('.domainLabel:visible').first().click();
    assert((await loc('.domainNote a').first().getAttribute('href')).startsWith('https://'));
    await click('#close');
  }
 }
 assert.deepEqual(errors,[]);
 console.log('疆域分期、独立开关、资料出处、跨年切换与分区定位通过。');
}finally{await b.close()}
