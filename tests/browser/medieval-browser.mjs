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
 const pages=["three-kingdoms","wei-jin-nan-bei","sui-tang","five-dynasties","liao-jin-song","yuan","ming","qing"];
 const samples=[234,383,755,951,1141,1293,1421,1853];
 const search=async q=>{await click('#find');await loc('#search').fill(q)};
 for(const [idx,id] of pages.entries()){
   await page.goto(url.replace('west.html',id+'.html#year=CE'+samples[idx]));
   await loc('.entry [aria-current]').waitFor();
   await shot(id);
   for(const [width,height] of [[1440,900],[1280,720],[1024,768]]){
     await page.setViewportSize({width,height});await settle();
     const issues=await page.evaluate(async()=>{
       const bad=[];
       for(const e of atlas.events){
         select(e);openDetail();focusItem();await new Promise(r=>requestAnimationFrame(r));
         const pin=document.querySelector('.site.here:not([hidden])');
         if(!pin||pin.lastElementChild.hidden||document.documentElement.scrollWidth>innerWidth||
            $('story').innerText.includes('undefined')||!pairedCity()||!$('story').querySelector('.references a'))bad.push(e.key);
       }
       return bad;
     });
     if(issues.length)errors.push(id+' '+width+' '+issues);
   }
   await page.setViewportSize({width:1440,height:900});
 }
 await click('#closeDetail');await search('1644年');
 assert.equal(await loc('#results [data-year="-1643"]').count(),2);
 await loc('#search').fill('1912年');
 await click('#results [data-volume="qing"]');
 await loc('.entry [aria-current]').waitFor();
 await loc('#eraName').getByText('清',{exact:true}).waitFor();
 await click('#readYear');assert.match(await loc('h1').innerText(),/临时政府/);
 await click('#next');
 assert.match(await loc('h1').innerText(),/清帝退位/);
 assert.equal(await loc('#next').isDisabled(),true);
 await page.reload();await click('#readYear');await loc('.entry [aria-current]').waitFor();
 assert.match(await loc('#story').innerText(),/2月12日/);
 assert.match(await loc('#story').innerText(),/清 · 旧地/);
 await click('#layers');assert(await loc('#todayKey').isVisible());await click('#close');
 assert(!await loc('#streams').isVisible());
 await shot('qing-1912');
 await click('.feature[href*="Q08"]');
 await loc('#routePins button.active').waitFor();assert.match(page.url(),/Q08&step=5/);
 assert.match(await loc('#story').innerText(),/宣统/);
 await shot('qing-end');
 await click('#prevStop');await click('.yearLink');
 await page.waitForURL(/qing.html#year=CE1912/);
 await click('#readYear');assert.match(await loc('h1').innerText(),/临时政府/);
 await search('960年');
 assert.equal(await loc('#results [data-year="-959"]').count(),2);
 await click('#results [data-volume="five-dynasties"]');
 await loc('.entry [aria-current]').waitFor();
 await loc('#eraName').getByText('五代十国').waitFor();assert.match(await loc('.entry [aria-current]').innerText(),/陈桥/);
 await search('1279年');
 await click('#results [data-volume="liao-jin-song"]');
 await loc('.entry [aria-current]').waitFor();
 await loc('#eraName').getByText('宋辽金').waitFor();await click('#readYear');assert.match(await loc('h1').innerText(),/崖山/);
 assert.equal(await loc('#next').isDisabled(),false);
 await shot('song-1279');
 await click('#pair');await loc('.today.primary:visible').waitFor();
 await click('.feature[href*="SL04"]');
 await loc('#routePins button.active').waitFor();assert.match(page.url(),/SL04&step=4/);
 await shot('song-court');
 await click('#prevStop');await click('.yearLink');
 await page.waitForURL(/CE1278/);await click('#readYear');assert.match(await loc('h1').innerText(),/赵昺/);
 await page.setViewportSize({width:1024,height:768});
 await loc('#volumePicker').selectOption('three-kingdoms.html');
 await page.waitForURL(/volume=three-kingdoms/);
 assert.equal(await loc('#date strong').innerText(),'公元189年');
 assert.deepEqual(errors,[]);
 console.log('八卷全部史事、三种桌面尺寸、跨卷检索、行朝专题与1912年终点通过。');
}finally{await b.close()}
