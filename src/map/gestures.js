function zoomBy(factor){
  const {w,h}=reading.view.frame;
  reading.view.move(factor,w/2,h/2);redraw();
}
function focusOn(record,close=false){
  const {z}=reading.view.frame;
  reading.view.set(...project(record.xy),Math.max(z,close ? .82 : .29));
  redraw();
}
$('plus').onclick=()=>zoomBy(1.42);
$('minus').onclick=()=>zoomBy(1/1.42);
$('home').onclick=()=>{reading.view.home();redraw()};
map.onkeydown=e=>{
  const offsets={ArrowLeft:[65,0],ArrowRight:[-65,0],ArrowDown:[0,-65],ArrowUp:[0,65]};
  if(offsets[e.key])reading.view.move(1,0,0,...offsets[e.key]);
  else if(['+','='].includes(e.key))zoomBy(1.42);
  else if(e.key==='-')zoomBy(1/1.42);
  else if(e.key==='Home')reading.view.home();
  else return;
  e.preventDefault();redraw();
};
map.addEventListener('wheel',e=>{
  e.preventDefault();
  const box=map.getBoundingClientRect();
  const delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?box.height:1);
  reading.view.move(Math.exp(-clamp(delta,-250,250)*.0022),e.clientX-box.left,e.clientY-box.top);
  redraw();
},{passive:false});

const pointers=new Map();
let dragged=false, start;
function gesture(){
  const [a,b=a]=pointers.values();
  return [(a.x+b.x)/2,(a.y+b.y)/2,Math.hypot(a.x-b.x,a.y-b.y)||1];
}
function pointer(e){
  const box=map.getBoundingClientRect();
  return {x:e.clientX-box.left,y:e.clientY-box.top};
}
map.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('#tools,#switches,#legend,#mapNote,#polityLegend')||pointers.size>=2)return;
  if(!pointers.size){dragged=false;start=pointer(e)}
  pointers.set(e.pointerId,pointer(e));
  e.target.setPointerCapture(e.pointerId);
};
map.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const pos=pointer(e);
  if(!dragged&&pointers.size===1&&Math.hypot(pos.x-start.x,pos.y-start.y)<4)return;
  dragged=true;map.classList.add('panning');
  const [x,y,d]=gesture();
  pointers.set(e.pointerId,pos);
  const [u,v,next]=gesture();
  reading.view.move(next/d,x,y,u,v);redraw();
};
map.onpointerup=map.onpointercancel=map.onlostpointercapture=e=>{
  pointers.delete(e.pointerId);
  if(!pointers.size)map.classList.remove('panning');
};
map.addEventListener('click',e=>{
  if(dragged&&e.detail&&!e.target.closest('#tools,#switches,#legend,#mapNote,#polityLegend'))e.stopPropagation();
},true);
