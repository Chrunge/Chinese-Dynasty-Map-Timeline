// Web Mercator, 512-pixel tiles at zoom 7. The relief starts at tile (100, 47).
const WORLD = 65536, WEST = -12288, EAST = 14336, NORTH = -7680, SOUTH = 12800;
const project = ([lon,lat]) => [
  (lon+180)*WORLD/360 - 51200,
  (1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*WORLD/2 - 24064
];
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));

function scaleBar(y,zoom,pixels) {
  const lat = Math.atan(Math.sinh(Math.PI*(1-2*(y+24064)/WORLD)));
  const kmPerPixel = 40075.016686*Math.cos(lat)/WORLD/zoom;
  const km = [1000,500,200,100,50,20,10,5,2,1].find(n=>n<=pixels*kmPerPixel) || 1;
  return {km,width:km/kmPerPixel};
}

// Smooth the manually sampled lines without moving the source vertices.
function curve(points,closed=false) {
  const p=points.map(project), n=p.length;
  const at=i=>p[closed ? (i+n)%n : clamp(i,0,n-1)];
  const handle=(a,b,c)=>b.map((v,k)=>v+(c[k]-a[k])/6);
  let d='M'+p[0];
  for(let i=0;i<(closed?n:n-1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),e=at(i+2);
    d+=' C'+handle(a,b,c)+' '+handle(e,c,b)+' '+c;
  }
  return d+(closed?' Z':'');
}

function camera(western=false,frame){
  let preset='home',expanded=false;
  // Include Liaodong, Hexi and the southern reach of Wu in the same view.
  if(western==='three-kingdoms')frame=[110.5,31.1,7200,6300];
  const [west,north]=project([72,55]),[east,south]=project([137,2]);
  const limit=(v,lo,hi,span)=>span>hi-lo?(lo+hi)/2:clamp(v,lo+span/2,hi-span/2);
  let w=1,h=1, min=0, max=1.85, x=0,y=0,z=0;
  function set(cx,cy,zoom){
    preset='';
    z=clamp(zoom,min,max);
    x=limit(cx,expanded?-19000:WEST,EAST,w/z);
    y=limit(cy,NORTH,SOUTH,h/z);
  }
  function home(){
    if(frame){
      const [lon,lat,width,height]=frame;
      set(...project([lon,lat]),Math.min(w/width,h/height));
      preset="home";return;
    }
    if(western==='war'){
      set(...project([113.46,35.52]),Math.min(w/3950,h/3220));
      preset='home';return;
    }
    if(western){
      set(...project([112.98,34.9]),Math.min(w/3050,h/2520));
      preset='home';return;
    }
    const portrait=w/h<1.12;
    const center=project(portrait?[114.5,34.26]:[113.18,34.02]);
    set(...center,Math.min(w/(portrait?1790:2450),h/(portrait?1860:1760)));
    preset='home';
  }
  function nationwide(){
    set((west+east)/2,(north+south)/2,Math.min(w*.91/(east-west),h*.97/(south-north)));
    preset='national';
  }
  function resize(width,height){
    w=width;h=height;min=Math.min(w*.91/(east-west),h*.97/(south-north));
    if(expanded)min=Math.min(min,w/23500);
    max=Math.max(1.85,min);
    if(preset==='home')home();else if(preset==='national')nationwide();else set(x,y,z);
  }
  function move(factor,fromX,fromY,toX=fromX,toY=fromY){
    const next=clamp(z*factor,min,max);
    set(x+(fromX-w/2)/z-(toX-w/2)/next,y+(fromY-h/2)/z-(toY-h/2)/next,next);
  }
  function expand(enabled){
    if(enabled===expanded)return;
    expanded=enabled;resize(w,h);
  }
  return {set,home,nationwide,resize,move,expand,get frame(){return {w,h,x,y,z,min,max,preset,left:w/2-x*z,top:h/2-y*z}}};
}
