import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
mkdirSync('.validation',{recursive:true});
const b=await chromium.launch({channel:'chrome'});
try{
const {default:assert}=await import('node:assert/strict');
const {pathToFileURL}=await import('node:url');
const url=pathToFileURL(process.cwd()+'/dist/chengpu.html').href;
const errors=[];
for(const [width,height] of [[1440,900],[390,844],[320,568]]){
 const touch=width<600;
 const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 p.setDefaultTimeout(3600);
 p.on('pageerror',err=>errors.push(String(err)));
 p.on('requestfailed',r=>errors.push(r.url()));
 await p.goto(url);
 const get=s=>p.locator(s);
 const tap=async s=>touch?get(s).tap():get(s).click();
 const transform=()=>get('#earth').evaluate(el=>el.style.transform);
 await get('.here').waitFor();
 assert.equal(await get('h1').innerText(),'城濮之战');
 await p.waitForFunction(()=>['region','national-map','relief'].some(id=>document.getElementById(id).naturalWidth));
 if(!touch){
   assert.equal(await get('#relief').getAttribute('src'),null);
   await tap('#plus');
   await p.waitForFunction(()=>document.getElementById('relief').naturalWidth===4608);
   await tap('#home');
 }
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 assert.ok(await get('.actions a[target]').getAttribute('href').then(s=>s.includes('event%3Ae25')));
 await p.waitForTimeout(250);
 const home=await transform();
 if(!touch){
   await tap('#landscapes');
   assert.equal(await get('#routes button').count(),8);
   await tap('[data-scene="0"]');
   await get('#gainKey:visible').waitFor();
   await p.waitForTimeout(240);
   await p.screenshot({path:'.validation/delta.png'});
   const coastView=await transform();
   const onLand=()=>p.evaluate(()=>{
     const [x,y]=project([121.5,31.24]),ctx=document.createElement('canvas').getContext('2d');
     return [geo.coast,geo.oldCoast,geo.changed].map(path=>ctx.isPointInPath(new Path2D(path),x,y,'evenodd'));
   });
   assert.deepEqual(await onLand(),[true,false,true]);
   for(const id of ['ancient','modern','compare']){
     await tap('[data-mode="'+id+'"]');await p.waitForTimeout(180);
     assert.equal(await transform(),coastView);
     assert.equal(await get('#gainKey').isVisible(),id==='compare');
     await p.screenshot({path:'.validation/delta-'+id+'.png'});
   }
   await tap('[data-next]');
   await p.reload();
   assert.equal(await get('h1').innerText(),'黄河北流');
   await p.waitForTimeout(260);
   await p.screenshot({path:'.validation/north.png'});
   for(let i=2;i<8;i++){
     await tap('[data-next]');
     assert.ok(await get('.references a').count());
     if(i===4){await p.waitForTimeout(240);await p.screenshot({path:'.validation/cloud.png'})}
   }
   await tap('.back');await tap('#home');
   await tap('[data-mode="ancient"]');
   await tap('#national');
   await get('#national[aria-pressed="true"]').waitFor();
   assert.ok(await get('.province:visible').count()>=16);
   await tap('[data-mode="modern"]');
   await get('.here:visible').waitFor({state:'hidden'});
   await p.waitForTimeout(200);
   await p.screenshot({path:'.validation/modern.png'});
   await tap('#national');
   await tap('[data-mode="compare"]');
   await get('.here:visible').waitFor();
   await get('.today.primary:visible').waitFor();
   assert.equal(await transform(),home);
   await p.screenshot({path:'.validation/compare.png'});
   await tap('#pair');
   await p.waitForTimeout(200);
   assert.ok(await get('.county:visible').count()>0);
   await p.screenshot({path:'.validation/pair.png'});
   await tap('#layers');
   await tap('[value="modernCities"]');
   await tap('#close');
   await get('.today:visible').first().waitFor({state:'hidden'});
   await tap('#find');
   await get('#search').fill('乌鲁木齐');
   await tap('#results button >> nth=0');
   await get('.today.primary:visible').waitFor();
   assert.equal(await get('.today.primary:visible').innerText(),'乌鲁木齐');
   assert.ok(await p.evaluate(()=>[...places.values(),...atlas.events].every(item=>cities.some(c=>c.name===referenceCity({book:atlas,place:item.id?item:null,chapter:item})))));
   await tap('#home');await tap('[data-mode="ancient"]');
 }
 for(const [i,key] of ['taoqiu','chengpu','jiantu','wen'].entries()){
   await tap('.chapter:nth-child('+(i+1)+')');
   assert.ok(p.url().endsWith('chapter='+key));
   await get('.here:visible').waitFor();
 }
 await tap('.chapter:nth-child(2)');
 await tap('#home');
 await get('#home').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
 await tap('.nation[aria-label="晋 · 绛"]');
 assert.match(await get('h1').innerText(),/晋/);
 assert.ok(p.url().includes('place=jin'));
 await p.reload();await get('.chosen:visible').first().waitFor();
 await tap('.back');await tap('#find');
 await get('#search').fill('晋国');
 assert.equal(await get('#results button').count(),1);
 await get('#search').fill('楚丘');
 await tap('#results button');
 assert.match(await get('h1').innerText(),/卫/);
 await tap('.loc');await p.waitForTimeout(100);
 assert.notEqual(await transform(),home);
 await tap('#layers');await tap('[value="streams"]');await tap('#close');
 assert.equal(await get('#streams').isVisible(),false);
 await tap('#sources');
 assert.match(await get('#content').innerText(),/经文/);
 await tap('#close');await tap('.back');await tap('#home');
 await p.waitForTimeout(150);
 assert.equal(await transform(),home);
 if(touch){
   await tap('#expand');assert.equal(await get('#expand').getAttribute('aria-expanded'),'true');
   await tap('#expand');await p.waitForTimeout(100);
   const client=await p.context().newCDPSession(p);
   const pinch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
   await pinch('touchStart',[{x:96,y:196},{x:176,y:196}]);
   await pinch('touchMove',[{x:72,y:196},{x:200,y:196}]);
   await pinch('touchEnd',[]);
 }else{
   await p.mouse.move(312,320);await p.mouse.wheel(0,-260);await p.waitForTimeout(180);
   const zoom=await transform();assert.notEqual(home,zoom);
   await p.mouse.down();await p.mouse.move(440,380,{steps:4});await p.mouse.up();await p.waitForTimeout(150);
   assert.notEqual(await transform(),zoom);
   await tap('#home');await get('#map').focus();await p.keyboard.press('ArrowLeft');
 }
 await p.waitForTimeout(180);
 assert.notEqual(home,await transform());
 await tap('#home');
 await p.goto(url+'?preview');await p.waitForTimeout(350);
 await p.screenshot({path:'.validation/'+(touch?width===390?'mobile':'small':'desktop')+'.png'});
 console.log('OK',width,height);await p.close();
}
assert.deepEqual(errors,[]);

}finally{await b.close()}
