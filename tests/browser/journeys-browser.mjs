import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
mkdirSync('.validation',{recursive:true});
const b=await chromium.launch({channel:'chrome'});
try{
 const page=await b.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(4500);
 const url=pathToFileURL(process.cwd()+'/dist/journeys.html').href;
 const loc=s=>page.locator(s);
 const click=s=>loc(s).click();
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(url+'#catalog');
 await loc('#cards button').first().waitFor();
 await loc('#era').selectOption('war');
 await loc('#query').fill('吴越争霸');
 await click('#cards [data-route="B16"]');
 assert.match(page.url(),/route=B16&step=8/);
 const ready=(id,i=0)=>page.waitForFunction(([id,i])=>typeof reading.route!=='undefined'&&reading.route?.id===id&&reading.index===i,[id,i]);
 await ready('B16',7);
 assert.equal(await loc('#topics [aria-pressed="true"]').count(),1);
 await click('a[href="journeys.html#catalog"]');
 await loc('#cards button').first().waitFor();
 await click('#close');
 await page.waitForURL(/route=B16&step=8/);
 await page.goto(url);
 await loc('#routePins button.active').waitFor();
 const topicCount=await loc('#topics button').count();
 assert.equal(topicCount,7);
 await click('#routePins button.active');
 assert.match(await loc('h1').innerText(),/自卫返鲁/);
 await click('#story [data-step="0"]');
 assert.equal(await page.evaluate(()=>document.querySelectorAll('[id]').length-new Set([...document.querySelectorAll('[id]')].map(n=>n.id)).size),0);
 await click('#compare');
 await loc('.today.primary:visible').waitFor();
 await click('#wholeRoute');await click('#modes [data-mode="ancient"]');
 await click('#find');await loc('#search').fill('从河内到长平');await loc('#results button').first().click();
 await ready('changping',5);assert.match(await loc('h1').innerText(),/河内到长平/);
 await page.reload();await ready('changping',5);assert.equal(await loc('#progress').innerText(),'06 / 09');
 await click('#layers');await click('#content input[value="sites"]');await click('#close');
 assert.equal(await loc('#routePins').isVisible(),false);
 await click('#nextStop');await loc('#routePins:visible').waitFor();
 await click('#catalog');
 assert.equal(await loc('#cards button').count(),69);
 await loc('#era').selectOption('west');
 assert.equal(await loc('#cards button').count(),2);
 await click('#cards [data-route="B01"]');
 await ready('B01');assert.match(await loc('#date span').innerText(),/西周/);
 await click('#track [data-step="2"]');
 await click('.yearLink');await click('#readYear');await click('.feature[href*="route=B01"]');
 await ready('B01',2);
 assert.match(page.url(),/B01&step=3/);
 await click('#topics [data-group="山河变迁"]');
 assert.equal(await loc('#landscapesList a').count(),8);
 await click('#cards [data-route="B16"]');
 await ready('B16');await click('#track [data-step="6"]');await ready('B16',6);
 assert.match(await loc('#date span').innerText(),/春秋/);
 await click('#nextStop');
 await ready('B16',7);assert.match(await loc('#date span').innerText(),/战国/);
 await click('#catalog');await loc('#query').fill('桂陵');
 await click('#cards [data-route="guiling"]');
 await page.waitForFunction(()=>reading.route?.id==='guiling');
 await click('#track [data-step="0"]');
 await click('#playRoute');await page.waitForTimeout(6200);
 assert.equal(await loc('#progress').innerText(),'02 / 05');
 await click('#playRoute');
 await click('.yearLink');await click('#readYear');await loc('.feature[href*="route=guiling"]').waitFor();
 await click('.feature[href*="route=guiling"]');await loc('#topics').waitFor();
 await ready('guiling',1);assert.match(page.url(),/guiling&step=2/);
 for(const [width,height] of [[1440,900],[1280,720],[1024,768]]){
  await page.setViewportSize({width,height});await settle();
  const bad=await page.evaluate(async()=>{
    const bad=[];
    for(const t of routes)for(const [i,s] of t.steps.entries()){
      await go(t.id,i,{read:true});await new Promise(r=>requestAnimationFrame(r));
      const a=document.querySelector('#routePins .active');
      const m=map.getBoundingClientRect(),r=a.getBoundingClientRect();
      if(document.querySelectorAll('#routePins .active').length!==1||!a||a.hidden||a.lastChild.hidden||r.top<m.top||r.bottom>m.bottom||r.left<m.left||r.right>m.right||
        document.documentElement.scrollWidth>innerWidth||$('story').innerText.includes('undefined')||
        $('track').querySelector('[aria-current=true]').dataset.step!=i||!pairedCity())bad.push(t.id+' '+(i+1));
    }
    return bad;
  });
  assert.deepEqual(bad,[],String(width));
 }
 assert.deepEqual(errors,[]);
 console.log('69 篇专题逐站、三种桌面尺寸、重访、古今对照、查找、图层、播放、链接与年表往返通过。');
}finally{await b.close()}
