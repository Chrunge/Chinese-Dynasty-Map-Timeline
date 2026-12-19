function layoutLabels({w,h,left,top,z}){
  const narrow=w<580, compact=matchMedia('(max-width:780px)').matches;
  // Reserve the tools and occupied text rectangles in screen pixels.
  const used=[[0,0,narrow?43:62,narrow?68:88],compact?[w-127,0,w,55]:[w-69,0,w,158],
    [0,h-(narrow?66:96),Math.min(w-90,550),h],[w-125,h-48,w,h]];
  if(readerHost.hasLegend){
    const legend=$('polityLegend'),card=$('mapNote');
    used[2]=[0,h-legend.offsetHeight-22,legend.offsetWidth+24,h];
    used[1]=[w-70,0,w,202];
    if(!card.hidden&&!compact)used.push([70,8,86+card.offsetWidth,24+card.offsetHeight]);
  }else if(!compact)used.push([68,0,480,72]);
  function fits(x,y,a,b){
    return x>=2&&y>=2&&x+a<=w-2&&y+b<=h-2&&
      !used.some(([l,t,r,d])=>x<r&&x+a>l&&y<d&&y+b>t);
  }
  function occupy(x,y,a,b,pad=2){used.push([x-pad,y-pad,x+a+pad,y+b+pad])}
  readerHost.layout({w,h,left,top,z},fits,occupy);
  const ref=reading.targetCity||pairedCity();
  const rank=l=>{
    if(reading.place&&l.siteId===reading.place.id)return -3;
    if(reading.place&&l.record===reading.place)return l.type==='city'?-2:-1;
    if(reading.chapter&&l.record===reading.chapter)return 0;
    if(l.record===ref&&!reading.scene&&z>.12)return 1;
    if(l.type==='province'&&z<.145)return 2;
    if(l.type==='today'&&l.record.tier===1)return 4;
    if(l.type==='today')return l.record.tier===3?8:6;
    if(l.type==='wetland')return 3.5;
    if(l.type==='river'||l.type==='modernRiver')return 5.5;
    if(l.type==='nation'||l.type==='site')return 3;
    if(l.type==='city')return 5;
    if(l.type==='landmark')return l.major?5.1:5.2;
    return 7;
  };
  let domainsPlaced=false;
  for(const l of labels.slice().sort((a,b)=>rank(a)-rank(b))){
    if(!domainsPlaced&&rank(l)>3){
      layoutDomains({w,h,left,top,z},fits,occupy);
      domainsPlaced=true;
    }
    const {el,type,record:p,text,angle,xy}=l;
    if(readerHost.dated&&(l.inactive||((type==='nation'||type==='city')&&hiddenPolities.has(p.id))||(type==='site'&&p!==reading.chapter))){el.hidden=true;continue}
    const active=!!reading.chapter&&p===reading.chapter, chosen=!!reading.place&&p===reading.place;
    let x=left+xy[0]*z, y=top+xy[1]*z;
    if(type==='landmark'){
      const primary=reading.place&&reading.place.id===l.siteId;
      el.classList.toggle('selected',!!primary);
      const a=text.length*14+21;
      el.hidden=reading.mode==='modern'||!layers.cities||(!primary&&z<(l.major ? .09 : .17))||!fits(x-a/2,y-10,a,20);
      if(!el.hidden){el.style.left=x+'px';el.style.top=y+'px';occupy(x-a/2,y-10,a,20)}
      continue;
    }
    if(type==='today'){
      const primary=p===reading.targetCity||(p===ref&&!reading.scene&&reading.mode==='compare');
      if(reading.mode==='ancient'||!layers.modernCities||x<6||x>w-6||y<6||y>h-6||
          (!primary&&z<(p.tier===1 ? .115 : p.tier===3 ? .70 : .255))||(primary&&!reading.targetCity&&z<.13)){
        el.hidden=true;continue;
      }
      const a=text.length*13+10,b=21;
      const free=fits(x-5,y-5,10,10);
      if(!free&&!primary){el.hidden=true;continue}
      const gap=free?7:23;
      const candidates=[[gap,-10],[-a-gap,-10],[-a/2,gap],[-a/2,-b-gap],[gap,gap],[-a-gap,-b-gap]];
      const pos=candidates.find(([dx,dy])=>fits(x+dx,y+dy,a,b));
      if(!pos){el.hidden=true;continue}
      el.hidden=false;
      el.classList.toggle('primary',primary);
      el.style.left=x+'px';el.style.top=y+'px';
      el.lastElementChild.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
      el.firstElementChild.hidden=false;
      if(free)occupy(x-5,y-5,10,10);
      occupy(x+pos[0],y+pos[1],a,b);
      continue;
    }
    if(type==='wetland'||type==='modernRiver'){
      const now=type==='modernRiver';
      const a=text.length*15+7,b=19;
      if((now?((reading.mode==='ancient'&&!layers.modernBase)||!layers.modernWater):(reading.mode==='modern'||!layers.wetlands))||
        z<(now ? .19 : .225)||!fits(x-a/2,y-b/2,a,b)){
        el.hidden=true;continue;
      }
      el.hidden=false;el.style.left=x+'px';el.style.top=y+'px';
      occupy(x-a/2,y-b/2,a,b);continue;
    }
    if(type==='islands'){
      el.hidden=reading.mode==='ancient'||!layers.borders||z<.10||!fits(x-25,y-17,50,14);
      if(!el.hidden){el.style.left=x+'px';el.style.top=(y-10)+'px';occupy(x-25,y-17,50,14)}
      continue;
    }
    if(type==='province'||type==='ocean'){
      const ocean=type==='ocean';
      const a=text.length*(ocean?22:14)+2,b=ocean?20:16;
      if(!ocean&&z<.14&&!fits(x-a/2,y-b/2,a,b)){
        const shifts=[[0,6],[0,-6],[6,0],[-6,0],[8,6],[-8,-6],[-8,6],[8,-6]];
        const offset=shifts.find(([dx,dy])=>fits(x+dx-a/2,y+dy-b/2,a,b));
        if(offset){x+=offset[0];y+=offset[1]}
      }
      if((!ocean&&(reading.mode==='ancient'||!layers.borders||z>.49))||!fits(x-a/2,y-b/2,a,b)){
        el.hidden=true;continue;
      }
      el.hidden=false;el.style.left=x+'px';el.style.top=y+'px';
      occupy(x-a/2,y-b/2,a,b);continue;
    }
    const layer={nation:'nations',city:'cities',site:'sites',river:'streams'}[type]||'land';
    if(reading.mode==='modern'||(z<(readerHost.data.home||readerHost.hasStops ? .075 : .11)&&!active&&!chosen)||!layers[layer]||x<0||x>w||y<0||y>h||
       (type==='site'&&!active&&z<.61)||(type==='tiny'&&z<.68)){
      el.hidden=true;continue;
    }
    el.classList.toggle('chosen',chosen);
    el.classList.toggle('here',active);
    el.style.left=x+'px';el.style.top=y+'px';
    if(type==='site'||type==='city'){
      const site=type==='site';
      const r=active?(z>=1.2?13:17):site?13:chosen?10:p.kind==='region'?8:6;
      if(!fits(x-r,y-r,r*2,r*2)){el.hidden=true;continue}
      el.hidden=false;
      const a=text.length*(active?18:14)+(site?22:2),b=site?30:18, gap=r+5;
      const offsets=[[gap,-b/2],[-gap-a,-b/2],[-a/2,-gap-b],[-a/2,gap]];
      if(active)offsets.unshift(offsets.splice(2,1)[0]);
      const duplicate=!site&&p.city===p.name&&(chosen?layers.nations:!nationLabels.get(p.id).hidden);
      const pos=!duplicate&&offsets.find(([dx,dy])=>fits(x+dx,y+dy,a,b));
      const name=el.lastElementChild;
      name.hidden=!pos;
      if(pos){
        name.style.transform='translate('+pos[0]+'px,'+pos[1]+'px)';
        occupy(x+pos[0],y+pos[1],a,b);
      }
      occupy(x-r,y-r,2*r,2*r);
    }else{
      const nation=type==='nation';
      const size=clamp(Math.round(z*78),narrow?23:28,44)*(nation?(l.scale??readerHost.scale(p)):.75);
      const rad=angle*Math.PI/180;
      const a=nation?size*text.length+1:Math.abs(Math.cos(rad))*text.length*19+16;
      const b=nation?size+1:Math.abs(Math.sin(rad))*text.length*19+18;
      if(nation&&!fits(x-a/2,y-b/2,a,b)){
        const shifts=[[0,6],[0,-6],[-7,0],[7,0],[7,7],[-7,7],[7,-7],[-7,-7]];
        if(readerHost.dated)shifts.push([0,-14],[0,14],[14,0],[-14,0]);
        const shift=shifts.find(([dx,dy])=>fits(x+dx-a/2,y+dy-b/2,a,b));
        if(shift){x+=shift[0];y+=shift[1];el.style.left=x+'px';el.style.top=y+'px'}
      }
      if(!fits(x-a/2,y-b/2,a,b)){el.hidden=true;continue}
      if(nation)el.style.setProperty('--size',size+'px');
      el.hidden=false;
      occupy(x-a/2,y-b/2,a,b);
    }
  }
}
