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
 for(const [volume,count] of [['spring',56],['war',53]]){
  await page.goto(url.replace('west.html',volume+'.html'));
  await loc('#reigns .current').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>atlas.events.length),count);
  await click('#territory');await click('#modal .ledger button:first-of-type');
  if(await loc('#detailPane').isVisible())await click('#closeDetail');
  await click('#directory');await click(volume==='spring'?'#modal [data-key="e25"]':'#modal [data-key="e79"]');
  await page.reload();await click('#readYear');await click('#layers');
  assert.match(await loc('h1').innerText(),volume==='spring'?/城濮/:/巴蜀/);
  await shot(volume+'-overview');
  const areas=loc('#legend [data-layer="areas"]');
  assert.equal(await areas.innerText(),'主要势力范围');
  await areas.click();
  assert.equal(await areas.getAttribute('aria-pressed'),'false');
  assert(!await loc('#areas').isVisible());
  await areas.click();
  assert.equal(await areas.getAttribute('aria-pressed'),'true');
  await areas.press('Space');await areas.press('Enter');await click('#close');
  assert(await loc('#areas').isVisible());
  if(volume==='spring')assert.equal(await loc('a[href="chengpu.html"]').count(),1);
  if(volume==='war'){
    await click('#story [data-land="巴地"]');
    assert.match(await loc('#landFocus').getAttribute('d'),/^M/);
    await click('#story [data-place="shu"]');
    assert.match(await loc('h1').innerText(),/蜀/);
    assert.match(page.url(),/year=317/);
    await page.goto(url.replace('west.html','war.html#year=316&event=e79'));
    if(await loc('#detailPane').isHidden())await click('#readYear');
    await loc('#story [data-land="蜀地"]').waitFor();
  }
  await click('#pair');await loc('.today.primary:visible').waitFor();
  await click('#layers');await click('[data-mode="ancient"]');await click('#close');
  await click('#find');await loc('#search').fill(volume==='spring'?'前529年':'前228年');await click('#results button:first-child');
  await click(volume==='spring'?'#story [data-place="chen"]':'#story [data-place="zhao"]');
  assert.match(await loc('h1').innerText(),volume==='spring'?/宛丘/:/代/);
  await click('#home');
  for(const [width,height] of [[1440,900],[1280,720],[1024,768]]){
   await page.setViewportSize({width,height});await settle();
   const issues=await page.evaluate(async ()=>{
    const bad=[];
    for(const e of atlas.events){
     select(e);openDetail();focusItem();
     await new Promise(r=>requestAnimationFrame(r));
     const pin=document.querySelector('.site.here:not([hidden])');
     if(!pin||pin.lastElementChild.hidden||document.documentElement.scrollWidth>innerWidth||$('story').innerText.includes('undefined'))bad.push(e.key);
    }
    return bad;
   });
   if(issues.length)errors.push(volume+' '+width+' '+issues);
  }
  await page.setViewportSize({width:1440,height:900});
  if(volume==='war')await shot('qin-united');
 }
 await loc('#volumePicker').selectOption('west.html');await loc('#eraName').getByText('西周').waitFor();
 await click('#territory');await click('#groupColors');await click('#close');
 await loc('#fiefKey:visible').waitFor();
 await page.evaluate(()=>showYear(806));await shot('fiefs');
 await click('#territory');await click('[data-state="shen"]');
 assert.match(await loc('h1').innerText(),/谢地/);
 assert.deepEqual(errors,[]);
 console.log('春秋战国全部史事、版图、分封、旧地、古今对照与三种桌面视口通过。');
}finally{await b.close()}
