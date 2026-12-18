// Keep dated territorial sketches separate from the timeline's local activity areas.
let domainRows=[],domainStamp=0,domainTable=null;
const domainKinds={line:'局部疆界',map:'分界示意',range:'区域概略',seat:'治所与驻地',office:'军政管辖',contact:'交往'};
function setDomains(table,period){
  const rows=(table?.entries||[]).filter(r=>r.start>=period.year&&r.end<=period.year&&(!r.state||period.active.has(r.state)));
  if(domainTable===table&&rows.length===domainRows.length&&rows.every((r,i)=>r===domainRows[i].record))return;
  domainTable=table;
  domainStamp++;
  for(const row of domainRows)row.el.remove();
  domainRows=rows.map(record=>{
    const {xy,areas,state,kind,name}=record;
    const color=period.active.get(state)?.color||'#35695b';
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
function paintDomains(ctx,z,land){
  if(!domainRows.length)return;
  ctx.save();
  ctx.clip(land,'evenodd');
  ctx.lineJoin='round';
  for(const {record,paths,color} of domainRows){
    const sketch=['map','line'].includes(record.kind);
    ctx.fillStyle=ctx.strokeStyle=color;
    ctx.setLineDash(sketch?[9/z,3/z]:[3/z,4/z]);
    ctx.lineWidth=(sketch?1.85:1.3)/z;
    for(const path of paths){
      if(record.kind!=='line'){ctx.globalAlpha=sketch ? .23:.14;ctx.fill(path)}
      ctx.globalAlpha=sketch ? .96:.78;ctx.stroke(path);
    }
  }
  ctx.restore();
}
function layoutDomains({w:width,h:height,left,top,z},fits,occupy){
  for(const {el,point,record} of domainRows){
    el.hidden=true;
    if(mode==='modern'||!layers.domains||continental)continue;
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
  return '<h3>疆域与设治</h3><p>长虚线表示据历史形势图概绘的政权分界，原图只画出一段的地方保留开放边线，短虚线圈出资料提到的主要地区。方形标记指治所或驻地，菱形指军政管理，空心圆只标交往。点标记可查依据。</p>'+
    '<p>底图坐标和轮廓由本项目概绘。图录的年份是本图选取的展示时段，机构存续时间见各条说明。留白处未绘，不能据此推算疆域面积。</p>';
}
function domainSummary(){
  if(!atlas.domains)return '';
  const title=domainRows.map(r=>r.record.name).join('、');
  const note=domainRows.some(r=>['map','line'].includes(r.record.kind))?'长虚线 · 形势图概绘':
    domainRows.some(r=>r.paths.length)?'短虚线 · 地区概略':'标记 · 地望参照';
  return '<div class="domainPanel"><button id="domainDetails">疆域与设治 · '+(title?'查依据':'本卷图录')+' →</button>'+
    (title?'<button id="domainOverview">看全图</button><small>'+note+'<br>'+title+'</small>':'<small>查看本卷有资料的年份</small>')+'</div>';
}
function domainDate(r){
  return r.start===r.end?westYear(r.start):westRange(r);
}
function openDomains(selected){
  if(atlas.journeys)pause();else stop();
  const table=domainTable||atlas.domains;
  const visible=domainRows.map(r=>r.record);
  const rows=selected?[selected]:[...visible,...table.entries.filter(r=>!visible.includes(r))];
  const year=atlas.journeys?route.steps[index].year:period.year;
  dialog(westYear(year)+' · 疆域与设治',domainGuide()+
    rows.map(r=>{
      const current=visible.includes(r);
      return '<section class="domainNote"><small>'+(current?'本年 · ':'')+domainKinds[r.kind]+'　'+domainDate(r)+'</small>'+
        '<h3>'+r.name+'</h3><p>'+r.note+'</p><div class="references">'+r.sources.map(id=>{
          const [title,url]=table.references[id];
          return '<a target="_blank" rel="noopener" href="'+url+'">'+title+' ↗</a>';
        }).join('')+'</div>'+(atlas.journeys?'':'<button class="domainMore" data-domain="'+table.entries.indexOf(r)+'">'+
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
    const capital=period.active.get(r.record.state);
    if(capital)pts.push(project(capital.xy));
  }
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
  const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys);
  const {w,h}=view.frame;
  layers.domains=true;
  if(mode==='modern')mode='compare';
  view.set((l+r)/2,(t+b)/2,Math.min(.55,w*.77/Math.max(r-l,1),h*.68/Math.max(b-t,1)));
  refresh();
}
