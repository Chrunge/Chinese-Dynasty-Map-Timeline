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
 await page.goto(url);
 await loc('.here:visible').waitFor();
 assert.equal(await loc('h1').innerText(),'牧野之战');
 assert.equal(await loc('#reigns button').count(),14);
 assert.equal(await loc('#reigns .current').innerText(),'武王');
 await shot('west');
 await click('#next');await click('#next');
 assert.equal(await loc('.dual button').count(),2);
 await click('.dual [data-key="e2"]');
 assert.equal(await loc('h1').innerText(),'唐叔虞受封');
 await page.reload();
 assert.equal(await loc('h1').innerText(),'唐叔虞受封');
 await loc('#year').focus();await page.keyboard.press('ArrowRight');
 assert.match(page.url(),/year=1041/);
 await settle();
 assert.equal(await loc('.here:visible').count(),0);
 assert.match(await loc('#story p').first().innerText(),/周公辅政/);
 await click('[data-index="5"]');
 assert.equal(await loc('#reigns .current').count(),2);
 assert.equal(await loc('#story > p').count(),2);
 await shot('west-transition');
 await click('#find');await loc('#search').fill('前1000年');await click('[data-year="1000"]');
 assert.match(await loc('#story p').first().innerText(),/成康之治/);
 await click('#directory');await click('#modal [data-key="e5"]');
 assert.equal(await loc('#date span').innerText(),'共和行政');
 await click('#next');await click('#next');await click('#next');await shot('west-zheng');
 await click('[data-place="zheng"]');
 assert.match(await loc('h1').innerText(),/郑地/);
 await click('#pair');await loc('.today.primary:visible').waitFor();
 await click('.back');await click('#next');await click('#next');
 assert.equal(await loc('h1').innerText(),'平王东迁');
 assert.equal(await loc('#next').isDisabled(),true);
 await shot('west-east');
 await click('#find');await loc('#search').fill('薄姑');
 await click('#results button');
 assert.match(await loc('h1').innerText(),/薄姑/);
 await click('#directory');await click('#modal [data-start="1046"]');
 await click('#play');await page.waitForTimeout(4900);
 assert.equal(await loc('h1').innerText(),'伯禽就鲁');
 await click('#play');
 for(const [width,height] of [[1440,900],[1280,720],[1024,768]]){
   await page.setViewportSize({width,height});await settle();
   for(let i=0;i<18;i++){
     const result=await page.evaluate(async idx=>{
       select(atlas.events[idx]);
       await new Promise(r=>requestAnimationFrame(r));
       const pin=document.querySelector('.site.here:not([hidden])');
       return [!!pin&&!pin.lastElementChild.hidden,document.documentElement.scrollWidth<=innerWidth];
     },i);
     assert.deepEqual(result,[true,true],'event '+i+' at '+width);
   }
 }
 await click('.volume a[href="index.html"]');
 await loc('#landscapes').waitFor();
 assert.equal(await loc('h1').innerText(),'城濮之战');
 await loc('#volumePicker').selectOption('west.html');
 await loc('#year').waitFor();
 assert.deepEqual(errors,[]);
 console.log('西周 18 个节点、同年切换、年份键盘、播放、查找、图层、跨时期入口与 3 种桌面尺寸均通过。');
}finally{await b.close()}
