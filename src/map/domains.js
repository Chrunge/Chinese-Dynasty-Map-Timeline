// Keep dated territorial sketches separate from the timeline's local activity areas.
let domainRows=[],domainStamp=0,domainTable=null;
const domainKinds={line:'局部疆界',map:'分界示意',range:'区域概略',seat:'治所与驻地',office:'军政管辖',contact:'交往',contested:'争夺地',neighbor:'周边势力',indirect:'羁縻'};
function setDomains(table,rows){
  if(domainTable===table&&rows.length===domainRows.length&&rows.every(({record,color},i)=>
    record===domainRows[i].record&&color===domainRows[i].stateColor))return;
  domainTable=table;
  domainStamp++;
  for(const row of domainRows)row.el.remove();
  domainRows=rows.map(({record,shapes,color:stateColor})=>{
    const {xy,kind,name}=record;
    const color=stateColor||({contested:'#944629',neighbor:'#77567d',indirect:'#986928'}[kind]||'#35695b');
    const el=document.createElement('button');
    el.className='domainLabel '+kind;el.hidden=true;
    el.textContent=name;el.title=record.note;
    el.setAttribute('aria-label',domainKinds[kind]+' · '+name+'，查阅依据');
    el.style.setProperty('--domain',color);
    el.onclick=()=>readerHost.inspect(record);
    $('labels').append(el);
    const rings=shapes.map(points=>points.map(project));
    const paths=rings.map(points=>new Path2D('M'+points.join('L')+(kind==='line'?'':'Z')));
    return {record,stateColor,el,point:project(xy),rings,paths,color};
  });
}
// Identical edges have one stroke even if two polygons traverse them in reverse.
function sharedEdges(rows){
  const edges=new Map();
  for(const {rings,record} of rows){
    if(record.kind!=='map'||hiddenPolities.has(record.state))continue;
    for(const points of rings)points.forEach((a,i)=>{
      const b=points[(i+1)%points.length];
      const key=String(a)<String(b)?a+'|'+b:b+'|'+a;
      if(!edges.has(key))edges.set(key,{a,b,states:new Set()});
      edges.get(key).states.add(record.state);
    });
  }
  return edges;
}
function paintDomains(ctx,z,land){
  if(!domainRows.length)return;
  ctx.save();
  ctx.clip(land,'evenodd');ctx.lineJoin=ctx.lineCap='round';
  for(const {record,paths,rings,color} of domainRows){
    if(hiddenPolities.has(record.state))continue;
    const kind=record.kind,primary=kind==='map',line=kind==='line';
    const weight=reading.accent&&reading.accent!==record.state ? .3 : 1;
    ctx.fillStyle=ctx.strokeStyle=color;
    ctx.setLineDash(line?[10/z,3/z,2/z,3/z]:[3/z,4/z]);
    ctx.lineWidth=(line?1.8:1.3)/z;
    for(const path of paths){
      if(!line){
        ctx.globalAlpha=weight*(reading.accent===record.state&&reading.accent ? .52 : primary ? .34 : .14);
        ctx.fill(path);
      }
      if(kind==='contested'){
        ctx.save();ctx.clip(path);ctx.globalAlpha=.64;ctx.setLineDash([]);
        const ring=ringsBounds(rings.flat());
        for(let x=ring.left;x<ring.right+ring.height;x+=8/z){
          ctx.beginPath();ctx.moveTo(x,ring.top);ctx.lineTo(x-ring.height,ring.top+ring.height);ctx.stroke();
        }
        ctx.restore();
      }
      if(!primary){ctx.globalAlpha=weight*.88;ctx.stroke(path)}
    }
  }
  ctx.setLineDash([]);
  const inside=new Path2D(),outside=new Path2D();
  for(const {a,b,states} of sharedEdges(domainRows).values()){
    const path=states.size>1?inside:outside;
    path.moveTo(...a);path.lineTo(...b);
  }
  for(const [path,width,tone] of [[outside,1.25,'#68503a'],[inside,3.5,'#fff5d8'],[inside,1.65,'#593f31']]){
    ctx.globalAlpha=.91;ctx.lineWidth=width/z;ctx.strokeStyle=tone;ctx.stroke(path);
  }
  ctx.restore();
}
function ringsBounds(points){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const top=Math.min(...ys);
  return {left:Math.min(...xs),right:Math.max(...xs),top,height:Math.max(...ys)-top};
}
function layoutDomains({w:width,h:height,left,top,z},fits,occupy){
  for(const {el,point,record} of domainRows){
    el.hidden=true;
    if(reading.mode==='modern'||!layers.domains||continental||hiddenPolities.has(record.state))continue;
    const x=left+point[0]*z,y=top+point[1]*z;
    if(record.kind==='map'&&layers.nations&&!nationLabels.get(record.state)?.hidden)continue;
    const w=record.name.length*13+24,h=24;
    // Leave the centre free for the capital or event at the same location.
    const offsets=[[-w/2,22],[-w/2,-47],[18,-12],[-w-18,-12],[16,18],[-w-16,-40]];
    const pos=offsets.find(([dx,dy])=>fits(x+dx,y+dy,w,h));
    if(!pos||x<0||y<0||x>width||y>height)continue;
    const a=x+pos[0],b=y+pos[1];
    el.style.left=a+'px';el.style.top=b+'px';
    const dx=clamp(-pos[0],0,w),dy=clamp(-pos[1],0,h);
    el.style.setProperty('--dx',(dx-1)+'px');
    el.style.setProperty('--dy',(dy-1)+'px');
    el.style.setProperty('--angle',Math.atan2(-pos[1]-dy,-pos[0]-dx)+'rad');
    el.style.setProperty('--length',Math.hypot(pos[0]+dx,pos[1]+dy)+'px');
    el.hidden=false;occupy(a,b,w,h);
  }
}
function fitDomains(record){
  const rows=domainRows.filter(r=>!record||r.record===record);
  if(!rows.length)return;
  const pts=rows.flatMap(r=>[r.point,...r.rings.flat()]);
  if(!record)for(const r of rows){
    const capital=reading.period.active.get(r.record.state);
    if(capital)pts.push(project(capital.xy));
  }
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
  const {w,h}=reading.view.frame;
  layers.domains=true;
  if(reading.mode==='modern')reading.mode='compare';
  reading.view.set((l+r)/2,(t+b)/2,Math.min(.55,w*.77/Math.max(r-l,1),h*.68/Math.max(b-t,1)));
  refresh();
}
