function marks(){
  stops.clear();mutedTracks.clear();
  $('routePins').replaceChildren();
  reading.route.steps.forEach(({site},i)=>{
    if(!stops.has(site)){
      const el=document.createElement('button');
      el.innerHTML='<i></i><b>'+sites[site].name+'</b>';
      const entries=[];
      el.onclick=()=>go(reading.route.id,entries[(entries.indexOf(reading.index)+1)%entries.length]);
      stops.set(site,{el,entries,point:project(sites[site].xy)});
      $('routePins').append(el);
    }
    stops.get(site).entries.push(i);
  });
  for(const [key,{entries,el}] of stops){
    el.title=sites[key].name+' · 第'+entries.map(i=>i+1).join('、')+'站'+(entries.length>1?' · 再点切换':'');
    el.setAttribute('aria-label',el.title);
  }
  const movement=reading.route.paths.filter(p=>p.type!=='association');
  const tracks=reading.route.tracks.map((t,k)=>movement.some(p=>p.track===k)?
    '<button class="trackToggle" data-track="'+k+'" aria-pressed="true"><i style="background:'+palette[k%palette.length]+'"></i>'+t+'</button>':'');
  $('lineKey').innerHTML=tracks.join('')+'<span>'+(movement.length?'点线索可显隐':'数字为阅读顺序')+'</span>';
  $('lineKey').onclick=e=>{
    const button=e.target.closest('[data-track]');
    if(!button)return;
    const k=Number(button.dataset.track);
    if(mutedTracks.has(k))mutedTracks.delete(k);else mutedTracks.add(k);
    button.setAttribute('aria-pressed',String(!mutedTracks.has(k)));redraw();
  };
  $('track').innerHTML=reading.route.steps.map((s,i)=>'<button data-step="'+i+'" title="'+when(s)+' · '+s.heading+'"><i>'+num(i+1)+'</i><b>'+nameAt(i)+'</b></button>').join('');
}
function fitRoute(){
  if(!reading.route)return;
  const pts=[...stops.values()].map(s=>s.point);
  const bounds=i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))];
  const [x,X]=bounds(0),[y,Y]=bounds(1),{w,h}=reading.view.frame;
  const z=Math.min((w-Math.min(210,w*.28))/(X-x),(h-Math.min(245,h*.5))/(Y-y),1.55);
  reading.view.set((x+X)/2,(y+Y)/2+7/z,z);
  overview=true;redraw();
}
function layoutStops({w,h,left,top,z},fits,occupy){
  const hidden=!layers.sites;
  for(const id of ['routePins','links','lineKey'])$(id).style.display=hidden?'none':'';
  if(hidden)return;
  const bottom=$('legend').offsetHeight+23;
  $('lineKey').style.bottom=bottom+'px';
  occupy(0,h-bottom-35,$('lineKey').offsetWidth+25,bottom+35);
  for(const m of stops.values()){
    m.x=m.point[0]*z+left;m.y=m.point[1]*z+top;
  }
  // Curvature only separates journeys between the same two sites.
  $('links').innerHTML=reading.route.paths.map(({from,to,track:k,type,certainty,via})=>{
    if(type==='association'||mutedTracks.has(k))return '';
    const a=stops.get(reading.route.steps[from-1].site),b=stops.get(reading.route.steps[to-1].site);
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    const s=Math.min(.24,95/d);
    const mid=[(a.x+b.x)/2-dy*s,(a.y+b.y)/2+dx*s];
    let path='M'+a.x+','+a.y+' Q'+mid+' '+b.x+','+b.y;
    const active=to===reading.index+1,past=to<=reading.index+1;
    let arrow='translate('+((a.x+b.x+2*mid[0])/4)+' '+((a.y+b.y+2*mid[1])/4)+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')';
    if(via){
      const pts=[[a.x,a.y],...via.map(([,x,y])=>{
        const [u,v]=project([x,y]);return [u*z+left,v*z+top];
      }),[b.x,b.y]];
      path='M'+pts.join(' L');
      let longest=0;
      for(let i=1;i<pts.length;i++){
        const [x,y]=pts[i-1],[u,v]=pts[i],len=Math.hypot(u-x,v-y);
        if(len<=longest)continue;
        longest=len;
        arrow='translate('+((x+u)/2)+' '+((y+v)/2)+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')';
      }
    }
    return '<g opacity="'+(active?1:past ? .87 : .58)+'"><path d="'+path+'" stroke="#fff9ea" stroke-width="5"/><path d="'+path+'" stroke="'+palette[k%palette.length]+'" stroke-width="'+(active?3.5:2.4)+'" stroke-dasharray="'+(certainty==='documented'?'none':type==='military'?'11 4 2 4':'7 4')+'"/>'+
      (d>62?'<path d="M-7,-5 6,0 -7,5 -4,0Z" fill="'+palette[k%palette.length]+'" transform="'+arrow+'"/>':'')+'</g>';
  }).join('');
  function siteLabel(key,el,x,y,r){
    const size=sites[key].name.length*15+16,gap=r+5,label=el.lastChild;
    const options=[[-size/2,-gap-25],[gap,-12],[-gap-size,-12],[-size/2,gap],[gap,gap],[-size-gap,gap],[gap,-gap-25],[-size-gap,-gap-25]];
    const pos=options.find(([dx,dy])=>fits(x+dx,y+dy,size,25));
    label.hidden=!pos;
    if(pos){
      label.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
      occupy(x+pos[0],y+pos[1],size,25);
    }
  }
  const rows=[...stops].sort((a,b)=>Number(b[1].entries.includes(reading.index))-Number(a[1].entries.includes(reading.index)));
  const visible=[];
  const leaders=[];
  for(const [key,m] of rows){
    const {el,entries}=m,here=entries.includes(reading.index),r=here?18:13;
    el.classList.toggle('active',here);
    el.setAttribute('aria-current',String(here));
    let {x,y}=m;
    el.hidden=x<0||y<0||x>w||y>h;
    if(el.hidden)continue;
    if(!here&&!fits(x-r,y-r,2*r,2*r)){
      const offsets=[[28,0],[-28,0],[0,-30],[0,30],[26,-26],[-26,-26],[26,26],[-26,26],[45,0],[-45,0]];
      const off=offsets.find(([dx,dy])=>fits(x+dx-r,y+dy-r,2*r,2*r));
      if(!off||z<.075){el.hidden=true;continue}
      x+=off[0];y+=off[1];
      leaders.push('<path d="M'+m.x+','+m.y+' L'+x+','+y+'" stroke="#87522e" stroke-width="1.2"/><circle cx="'+m.x+'" cy="'+m.y+'" r="2" fill="#87522e"/>');
    }
    const step=here?reading.index:entries.findLast(i=>i<reading.index)??entries[0];
    el.className=here?'active':step<reading.index?'passed':'';
    el.firstChild.textContent=step+1;
    el.style.left=x+'px';el.style.top=y+'px';
    occupy(x-r,y-r,r*2,r*2);
    if(here)siteLabel(key,el,x,y,r);
    else visible.push([key,el,x,y,r]);
  }
  $('links').insertAdjacentHTML('beforeend',leaders.join(''));
  for(const args of visible)siteLabel(...args);
}
