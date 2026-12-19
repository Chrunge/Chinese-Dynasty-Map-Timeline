// All terrain resolutions share the same Mercator origin. Draw only visible pixels.
const shapes=Object.fromEntries(['coast','oldCoast','oldEdge','nowEdge','changed','mainRivers','tributaries','lakes','divisions','country','frontier','maritime']
  .map(key=>[key,new Path2D(geo[key])]));
const sea=new Path2D(shapes.coast);
sea.rect(-12288,-7680,26624,20480);
const oldSea=new Path2D(shapes.oldCoast);
oldSea.rect(-12288,-7680,26624,20480);
const wetPaths=landscape.wetlands.map(([name,,,points,type])=>[new Path2D(curve(points,true)),type,name]);
const pools=landscape.pools.map(pts=>new Path2D(curve(pts,true)));
const outlets=landscape.modernLinks.map(pts=>new Path2D(curve(pts)));
const terrainTiles=[
  ['national-map',-12288,-7680,26624,20480],
  ['overview',-12288,-7680,26624,20480],
  ['region',0,0,4608,4096],
  ['relief',0,0,4608,4096],
  ['central',1536,1280,1792,1280]
];

let cached=null,continental=null;
function useContinentalMap(data){
  continental=data&&Object.fromEntries(Object.entries(data).map(([k,v])=>[k,new Path2D(v)]));
  cached=null;
}
function paintBase(canvas,frame,layers,mode){
  const {w,h,z,left,top}=frame;
  const margin=130;
  // Select coverage from the viewport, not its invisible panning margin.
  const outside=left>0||top>0||left+4608*z<w||top+4096*z<h;
  const key=[w,h,z,outside,devicePixelRatio,mode,domainStamp,layers.domains,layers.modernBase,layers.relief,layers.borders,layers.wetlands,layers.coasts,layers.modernWater,
    ...terrainTiles.map(([key])=>document.getElementById(key).naturalWidth)].join('/');
  if(cached&&cached.key===key&&Math.abs(left-cached.left)<margin&&Math.abs(top-cached.top)<margin){
    canvas.style.transform='translate('+(left-cached.left-margin)+'px,'+(top-cached.top-margin)+'px)';
    return;
  }
  cached={key,left,top};
  canvas.style.transform='translate(-'+margin+'px,-'+margin+'px)';
  canvas.style.width=(w+margin*2)+'px';canvas.style.height=(h+margin*2)+'px';
  renderBase(canvas,{w:w+margin*2,h:h+margin*2,z,left:left+margin,top:top+margin},layers,mode,outside);
}
function renderBase(canvas,{w,h,z,left,top},layers,mode,outside){
  const modern=mode!=='ancient', compare=mode==='compare';
  const paleoshore=mode==='ancient'&&layers.coasts;
  const coast=paleoshore?shapes.oldCoast:shapes.coast;
  const dpr=Math.min(devicePixelRatio,2);
  const width=Math.round(w*dpr),height=Math.round(h*dpr);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#e6e3d6';
  ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate(left,top);ctx.scale(z,z);
  if(continental){
    ctx.fillStyle='#97c3cf';ctx.fillRect(-19000,-7680,33336,20480);
    ctx.fillStyle='#f0e9d4';ctx.fill(continental.land,'evenodd');
    ctx.strokeStyle='#487884';ctx.lineWidth=1/z;ctx.stroke(continental.land);
    if(layers.modernWater){
      ctx.fillStyle='#96c2cb';ctx.fill(continental.lakes,'evenodd');
      ctx.strokeStyle='#75a5b2';ctx.lineWidth=.85/z;ctx.stroke(continental.rivers);
    }
    if(modern&&layers.borders){
      ctx.strokeStyle='#556c7e';ctx.stroke(shapes.divisions);ctx.stroke(shapes.frontier);
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();ctx.rect(-12288,-7680,26624,20480);ctx.clip();
  ctx.fillStyle='#f2eddf';ctx.fillRect(-12288,-7680,26624,20480);
  if(layers.relief){
    const wanted=new Set();
    if(z<.14||outside)wanted.add(z<.32?'national-map':'overview');
    if(z>=.14)wanted.add(z<.48?'region':'relief');
    if(z>=.56)wanted.add('central');
    for(const [id,x,y,a,b] of terrainTiles){
      // Keep a loaded preview visible while the detailed tile is in flight.
      if(!wanted.has(id)&&!(id==='region'&&wanted.has('relief'))&&
         !(id==='national-map'&&wanted.has('overview')))continue;
      const img=document.getElementById(id);
      if(left+(x+a)*z<0||top+(y+b)*z<0||left+x*z>w||top+y*z>h)continue;
      if(wanted.has(id)&&!img.hasAttribute('src'))img.src=img.dataset.src;
      if(!img.naturalWidth||!img.complete)continue;
      ctx.drawImage(img,x,y,a,b);
    }
  }
  if(atlas.timeline&&!atlas.journeys){
    ctx.fillStyle='rgba(246,239,225,.42)';
    ctx.fillRect(-12288,-7680,26624,20480);
  }
  function stroke(path,color,pixels){
    ctx.strokeStyle=color;ctx.lineWidth=pixels/z;ctx.stroke(path);
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  if(modern&&layers.borders){
    const backdrop=new Path2D(shapes.country);
    backdrop.rect(-12288,-7680,26624,20480);
    ctx.fillStyle='rgba(247,244,231,.46)';ctx.fill(backdrop,'evenodd');
    stroke(shapes.divisions,'#fffcefaa',2.5);
    stroke(shapes.divisions,'#4d6687',1.05);
    stroke(shapes.frontier,'#faf5e5',3.4);
    stroke(shapes.frontier,'#384b65',1.7);
  }
  if(mode!=='modern'&&layers.domains)paintDomains(ctx,z,coast);
  ctx.save();
  ctx.clip(paleoshore?oldSea:sea,'evenodd');
  const seaTone=ctx.createLinearGradient(1700,0,7000,5000);
  seaTone.addColorStop(0,'#b4cfd7');
  seaTone.addColorStop(1,'#8db3c3');
  ctx.fillStyle=seaTone;ctx.fillRect(-12288,-7680,26624,20480);
  for(const [width,color] of [[10,'#b1d8dc'],[4,'#d0e8df']]){
    stroke(coast,color,width);
  }
  ctx.restore();
  stroke(coast,'#2c687a',1.15);
  // At small scales a marsh is shown as a textured belt, never a solid lake.
  function hatch(path,color,tilt){
    const tile=document.createElement('canvas');
    tile.width=tile.height=12;
    const brush=tile.getContext('2d');
    brush.strokeStyle=color;brush.lineWidth=1.1;
    if(tilt){
      brush.moveTo(0,12);brush.lineTo(12,0);
    }else{
      brush.moveTo(1,4);brush.lineTo(6,4);brush.moveTo(6,10);brush.lineTo(10,10);
      brush.moveTo(3,4);brush.lineTo(2,1);brush.moveTo(3,4);brush.lineTo(5,2);
    }
    brush.stroke();
    const pattern=ctx.createPattern(tile,'repeat');
    pattern.setTransform(new DOMMatrix().scale(1/z));
    ctx.fillStyle=pattern;ctx.fill(path,'evenodd');
  }
  if(layers.coasts&&mode!=='modern'){
    if(compare){
      ctx.fillStyle='#f2c771a1';ctx.fill(shapes.changed,'evenodd');
      hatch(shapes.changed,'#9b601354',true);
    }
    stroke(shapes.oldEdge,'#77b4ac80',9);
    stroke(shapes.oldEdge,'#146b6a',1.75);
    if(compare){
      ctx.setLineDash([5/z,3/z]);stroke(shapes.nowEdge,'#fdf5d6',1.6);ctx.setLineDash([]);
    }
  }
  if((modern||layers.modernBase)&&layers.modernWater){
    ctx.fillStyle=compare?'#83abd35c':'#91c5d2';ctx.fill(shapes.lakes,'evenodd');
    if(compare)ctx.setLineDash([5/z,4/z]);
    stroke(shapes.lakes,'#477ca5',.85);
    const tone=compare?'#355d9bd9':'#347c9d';
    stroke(shapes.tributaries,tone,compare?1.05:1.35);
    stroke(shapes.mainRivers,tone,compare?1.7:2.2);
    outlets.forEach((path,i)=>stroke(path,tone,i===0?1.9:1.1));
    ctx.setLineDash([]);
  }
  if(layers.wetlands&&mode!=='modern'){
    for(const [path,type] of wetPaths){
      const marsh=type==='marsh';
      ctx.fillStyle=marsh?'#7ab89b66':'#65b5bdaf';
      ctx.fill(path);
      if(marsh)hatch(path,'#24665c99',false);
      stroke(path,marsh?'#43847799':'#318495bb',.8);
    }
    ctx.fillStyle='#62acb887';
    for(const path of pools)ctx.fill(path);
  }
  if(modern&&layers.borders){
    // The provincial dataset generalises tiny islands and reefs. Use locator dots.
    ctx.fillStyle='#36677a';ctx.beginPath();
    for(const [x,y] of geo.reefs){
      const radius=(z<.1 ? .8 : 1.5)/z;
      ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,2*Math.PI);
    }
    ctx.fill();
    ctx.fillStyle='#364d69';ctx.fill(shapes.maritime);
    stroke(shapes.maritime,'#364d69',1);
  }
  ctx.restore();
}
