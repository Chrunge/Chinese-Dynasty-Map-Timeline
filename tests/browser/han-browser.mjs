import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
mkdirSync('.validation',{recursive:true});
const b=await chromium.launch({channel:'chrome'});
try{
 const page=await b.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(4500);
 const url=pathToFileURL(process.cwd()+'/dist/west.html').href;
 const loc=s=>page.locator(s);
 const click=s=>loc(s).click();
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 const shot=async name=>{await settle();await page.screenshot({path:'.validation/'+name+'.png'})};
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const search=async q=>{await click('#find');await loc('#search').fill(q);await loc('#results button').first().click()};
 const requests=[];
 page.on('request',r=>requests.push(r.url()));
 await page.goto(url.replace('west.html','qin-han.html'));
 assert.equal(await loc('#date strong').innerText(),'前221年');
 assert.equal(requests.filter(s=>s.endsWith('.data.js')).length,1);
 assert.equal(await loc('#reigns button').count(),10);
 await search('前1年');
 await click('#fold');await loc('#year').focus();await page.keyboard.press('ArrowRight');
 assert.match(page.url(),/year=CE1/);
 assert.equal(await loc('#date strong').innerText(),'公元1年');
 await page.reload();
 assert.match(await loc('#date span').innerText(),/汉平帝/);
 await page.keyboard.press('Tab');
 await search('公元9年');await click('#readYear');
 await click('#story [data-place="xin"]');
 assert.match(await loc('h1').innerText(),/常安/);
 await search('乌垒');
 assert.match(await loc('h1').innerText(),/乌垒/);
 await page.reload();await click('#pair');
 await loc('.today.primary:visible').waitFor();
 await search('前632年');await page.waitForURL(/year=632.*volume=spring/);
 await click('#find');await loc('#search').fill('公元208年');await click('#results [data-volume="qin-han"]');await page.waitForURL(/qin-han.html#year=CE208/);
 await click('#readYear');assert.match(await loc('h1').innerText(),/赤壁/);
 await search('前121年');await click('#story [data-place="western-han"]');
 await click('#story .change summary');
 assert.match(await loc('#story [data-land="河西"] small').innerText(),/前121年/);
 await search('前60年');
 await click('.feature[href*="route=H02"]');
 await loc('#topics').waitFor();
 assert.match(await loc('h1').innerText(),/并护/);
 await click('#nextStop');await click('.yearLink');
 await page.waitForURL(/qin-han.html#year=CE91/);
 await click('#readYear');assert.match(await loc('h1').innerText(),/班超/);await click('#closeDetail');
 await click('#territory');
 await loc('.ledger [data-land="河西"]').first().click();
 await loc('#landFocus[d]').waitFor({state:'attached'});
 await search('公元220年');await click('#home');
 await shot('han-end');
 for(const [width,height] of [[1440,900],[1280,720],[1024,768]]){
   await page.setViewportSize({width,height});await settle();
   const issues=await page.evaluate(async ()=>{
     const bad=[];
     for(const e of atlas.events){
       select(e);openDetail();focusItem();
       await new Promise(r=>requestAnimationFrame(r));
       const pin=document.querySelector('.site.here:not([hidden])');
       if(!pin||pin.lastElementChild.hidden||document.documentElement.scrollWidth>innerWidth||
          $('story').innerText.includes('undefined')||!pairedCity()||!$('story').querySelector('.references a'))bad.push(e.key);
     }
     return bad;
   });
   if(issues.length)errors.push(width+' '+issues);
 }
 assert.deepEqual(errors,[]);
 console.log('秦汉分卷加载、跨公元、跨卷查找、史源、古今对照、版图、专题及三个尺寸下的45项史事通过。');
}finally{await b.close()}
