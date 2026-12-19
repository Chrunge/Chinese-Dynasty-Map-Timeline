// Keep dated territorial sketches separate from the timeline's local activity areas.
let domainRows=[],domainStamp=0,domainTable=null;
const domainKinds={line:'局部疆界',map:'分界示意',range:'区域概略',seat:'治所与驻地',office:'军政管辖',contact:'交往',contested:'争夺地',neighbor:'周边势力',indirect:'羁縻'};
function setDomains(table,context){
  const rows=(table?.entries||[]).filter(r=>r.start>=context.year&&r.end<=context.year&&(!r.state||context.active.has(r.state)));
  if(domainTable===table&&rows.length===domainRows.length&&rows.every((r,i)=>r===domainRows[i].record))return;
  domainTable=table;
  domainStamp++;
  for(const row of domainRows)row.el.remove();
  domainRows=rows.map(record=>{
    const {xy,areas,state,kind,name}=record;
    const color=context.active.get(state)?.color||({contested:'#944629',neighbor:'#77567d',indirect:'#986928'}[kind]||'#35695b');
    const el=document.createElement('button');
    el.className='domainLabel '+kind;el.hidden=true;
    el.textContent=name;el.title=record.note;
    el.setAttribute('aria-label',domainKinds[kind]+' · '+name+'，查阅依据');
    el.style.setProperty('--domain',color);
    el.onclick=()=>openDomains(record);
    $('labels').append(el);
    const rings=areas.map(key=>table.regions[key].map(project));
    const paths=rings.map(points=>new Path2D('M'+points.join('L')+(kind==='line'?'':'Z')));
    return {record,el,point:project(xy),rings,paths,color};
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
function domainGuide(){
  return '<h3>疆域与设治</h3><p>实线是据教学形势图概绘的分界，相邻地区共用一条边。点划线只画原图所见的局部疆界，短虚线圈出大致区域，斜纹标出争夺地。方形为治所，菱形为军政管理，三角为羁縻，空心方框为周边势力，空心圆为交往。点标记可查依据。</p>'+
    '<p>底图坐标和轮廓由本项目概绘。图录的年份是本图选取的展示时段，机构存续时间见各条说明。留白处未绘，不能据此推算疆域面积。</p>';
}
function domainSummary(){
  if(!reading.book.domains)return '';
  const title=domainRows.map(r=>r.record.name).join('、');
  const note=domainRows.some(r=>['map','line'].includes(r.record.kind))?'实线或点划线 · 形势图概绘':
    domainRows.some(r=>r.paths.length)?'短虚线 · 地区概略':'标记 · 地望参照';
  return '<div class="domainPanel"><button id="domainDetails">疆域与设治 · '+(title?'查依据':'本卷图录')+' →</button>'+
    (title?'<button id="domainOverview">看全图</button><small>'+note+'<br>'+title+'</small>':'<small>查看本卷有资料的年份</small>')+'</div>';
}
function domainDate(r){
  return r.start===r.end?westYear(r.start):westRange(r);
}
function openDomains(selected){
  if(reading.book.journeys)pause();else stop();
  const table=domainTable||reading.book.domains;
  const visible=domainRows.map(r=>r.record);
  const rows=selected?[selected]:[...visible,...table.entries.filter(r=>!visible.includes(r))];
  const year=reading.book.journeys?reading.route.steps[reading.index].year:reading.period.year;
  dialog(westYear(year)+' · 疆域与设治',domainGuide()+
    rows.map(r=>{
      const current=visible.includes(r);
      return '<section class="domainNote"><small>'+(current?'本年 · ':'')+domainKinds[r.kind]+'　'+domainDate(r)+(r.basis?' · '+r.basis:'')+'</small>'+
        '<h3>'+r.name+'</h3><p>'+r.note+'</p><div class="references">'+r.sources.map(id=>{
          const [title,url]=table.references[id];
          return '<a target="_blank" rel="noopener" href="'+url+'">'+title+' ↗</a>';
        }).join('')+'</div>'+(reading.book.journeys?'':'<button class="domainMore" data-domain="'+table.entries.indexOf(r)+'">'+
        (current?'查看位置':'转到'+westYear(r.start))+' →</button>')+'</section>';
    }).join(''));
  for(const button of $('content').querySelectorAll('[data-domain]'))button.onclick=()=>{
    const r=table.entries[+button.dataset.domain];
    modal.close();
    if(!visible.includes(r))showYear(r.start,null,null,{home:true});
    fitDomains(r);
  };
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
