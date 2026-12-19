// All axis geometry is measured in years after the beginning of the first volume.
const eraStart=volumes[0].start,eraEnd=volumes.at(-1).last;
const allYears=eraStart-eraEnd+1;
const axis=$('axis');
let offset=0,windowYears=allYears,dragAxis,axisKey;
const eraColors=['#865337','#57765e','#985339','#59748a','#996b30','#706483','#ad5942','#477e76','#506986','#7e704b','#a44637','#396b68'];
const eventsById=new Map();
for(const {events,volume} of volumes){
  for(const [year,key,id] of events){
    if(!eventsById.has(id))eventsById.set(id,[]);
    eventsById.get(id).push({year,key,id,volume});
  }
}
const chronology=[...eventsById.values()].sort((a,b)=>b[0].year-a[0].year);
const shortYear=y=>y>0?'前'+y:String(1-y);
function stepTarget(dir,annual=false){
  if(annual){
    const year=reading.period.year-dir;
    return volumeFor(volumes,year,reading.book.volume)&&{year};
  }
  const index=reading.chapter?chronology.findIndex(group=>group.some(e=>e.volume===reading.book.volume&&e.key===reading.chapter.key)):-1;
  const target=index>=0?chronology[index+dir]:dir===1?chronology.find(g=>g[0].year<reading.period.year):chronology.findLast(g=>g[0].year>reading.period.year);
  return target?.find(e=>e.volume===reading.book.volume)||target?.[0];
}
function stepTime(dir,play=false){
  const target=stepTarget(dir,$('playMode').value==='years');
  if(!target)return false;
  return goYear(target.year,target.volume,target.key,null,{replace:play,play});
}
function updateControls(){
  const years=$('playMode').value==='years';
  for(const [id,dir,title] of [['previous',-1,years?'上一年':'上一件史事'],['next',1,years?'下一年':'下一件史事']]){
    $(id).disabled=!stepTarget(dir,years);
    $(id).title=title;$(id).setAttribute('aria-label',title);
  }
}
function drawAxis(follow=false){
  const width=axis.clientWidth;
  if(!width)return;
  $('axis').classList.toggle('compactAxis',width<1080);
  const pos=eraStart-reading.period.year+.5;
  if(follow&&(pos<offset||pos>offset+windowYears))offset=pos-windowYears/2;
  offset=clamp(offset,0,allYears-windowYears);
  const x=t=>(t-offset)*width/windowYears;
  $('needle').style.left=x(pos)+'px';
  $('needle').hidden=x(pos)<0||x(pos)>width;
  const key=[offset,windowYears,width,reading.book.volume].join('/');
  if(key===axisKey)return;
  axisKey=key;
  const detail=windowYears<Math.min(540,width*.55);
  const bands=[];
  function band(v,i,start,end,title,row,rows,state='',color){
    const l=Math.max(0,x(eraStart-start)),r=Math.min(width,x(eraStart-end+1)),w=r-l;
    if(w<1)return;
    const active=v.volume===reading.book.volume&&!state;
    const label=w>title.length*13+6?title:w>=17?({'魏晋南北朝':'魏晋','五代十国':'五代','宋辽金':'宋辽'}[title]||title.slice(0,2)):'';
    const tip=title+' · '+westRange({start,end});
    bands.push('<button '+(w<28?'class="tight" ':'')+'data-volume="'+v.volume+'" data-polity="'+state+'" data-from="'+start+'" data-to="'+end+'" title="'+tip+'" aria-label="'+tip+'"'+(active?' aria-current="true"':'')+
      ' style="--dye:'+(color||eraColors[i%eraColors.length])+';left:'+l+'px;width:'+w+'px;top:'+(state?row*21+'px':row*100/rows+'%')+';height:'+(state?'21px':100/rows+'%')+'">'+label+'</button>');
  }
  // Volumes can overlap. Reserve a second row only where adjacent volumes overlap.
  volumes.forEach((v,i)=>{
    const prior=volumes[i-1],next=volumes[i+1];
    const twin=prior&&prior.last-v.start<-2||next&&v.last-next.start<-2;
    band(v,i,v.start,v.last,v.title,twin?i%2:0,twin?2:1);
  });
  if(detail){
    // Greedy interval packing keeps concurrent polities on separate rows.
    const ends=[],list=[];
    const midpoint=eraStart-Math.floor(offset+windowYears/2);
    const v=volumeFor(volumes,midpoint,reading.book.volume);
    for(const [start,end,name,color,id] of v.bands){
      if(x(eraStart-end+1)>0&&x(eraStart-start)<width)list.push({start,end,name,color,id});
    }
    list.sort((a,b)=>b.start-a.start||a.end-b.end);
    for(const item of list){
      let row=ends.findIndex(last=>last>item.start);
      if(row<0)row=ends.length;
      ends[row]=item.end;item.row=row;
    }
    const rows=ends.length;
    const panel=rows?'<div class="concurrent" style="height:'+rows*21+'px">':'';
    if(rows){
      bands.push(panel);
      for(const {name,color,id,start,end,row} of list)band(v,0,start,end,name,row,rows,id,color);
      bands.push('</div>');
    }
    axis.style.setProperty('--lanes',Math.min(rows,4)*21+'px');
  }else axis.style.setProperty('--lanes','0px');
  $('axisBands').innerHTML=bands.join('');
  const interval=[1,2,5,10,20,25,50,100,200,500,1000].find(n=>n*width/windowYears>=58)||1000;
  const ticks=[];
  for(let y=Math.min(eraStart,Math.ceil(eraStart-offset));y>=Math.max(eraEnd,eraStart-offset-windowYears);y--){
    const n=y>0?y:1-y;
    if(x(eraStart-y+.5)<20||x(eraStart-y+.5)>width-20)continue;
    if(n%interval!==0&&!(y===0&&interval>1))continue;
    ticks.push('<span style="left:'+x(eraStart-y+.5)+'px">'+shortYear(y)+'</span>');
  }
  $('ruler').innerHTML=ticks.join('');
}
function zoomAxis(factor,fraction){
  const before=windowYears;
  windowYears=clamp(before*factor,12,allYears);
  offset+=(before-windowYears)*fraction;
  drawAxis();
}
axis.addEventListener('wheel',e=>{
  const rows=e.target.closest('.concurrent');
  if(rows&&e.shiftKey){e.preventDefault();rows.scrollTop+=e.deltaY||e.deltaX;return}
  e.preventDefault();
  zoomAxis(Math.exp(clamp(e.deltaY,-200,200)*.003),(e.clientX-axis.getBoundingClientRect().left)/axis.clientWidth);
},{passive:false});
const hoverYear=document.createElement('output');
hoverYear.id='hoverYear';hoverYear.hidden=true;
axis.parentElement.append(hoverYear);
function yearAt(clientX){
  const fraction=(clientX-axis.getBoundingClientRect().left)/axis.clientWidth;
  return eraStart-clamp(Math.floor(offset+fraction*windowYears),0,allYears-1);
}
function showHover(e){
  const y=yearAt(e.clientX),book=volumeFor(volumes,y,reading.book.volume);
  hoverYear.textContent=westYear(y)+' · '+book.title;
  hoverYear.style.left=clamp(e.clientX-axis.parentElement.getBoundingClientRect().left,80,axis.parentElement.clientWidth-80)+'px';
  hoverYear.hidden=false;
}
axis.onpointerleave=()=>{hoverYear.hidden=true};
axis.onpointerdown=e=>{
  if(e.button!==0)return;
  if(e.target.matches('.concurrent'))return;
  stop();axis.focus({preventScroll:true});
  dragAxis={x:e.clientX,left:offset,btn:e.target.closest('button'),moved:false,scrub:windowYears===allYears||!!e.target.closest('#ruler')};
  axis.setPointerCapture(e.pointerId);
};
axis.onpointermove=e=>{
  showHover(e);
  if(!dragAxis)return;
  const dx=e.clientX-dragAxis.x;
  if(!dragAxis.moved&&Math.abs(dx)<4)return;
  dragAxis.moved=true;
  if(dragAxis.scrub)return;
  offset=dragAxis.left-dx*windowYears/axis.clientWidth;
  drawAxis();
};
async function chooseBand(btn){
  const {volume,from,to,polity}=btn.dataset;
  const year=clamp(reading.period.year,+to,+from);
  if(await goYear(reading.period.year===year?year:+from,volume)&&polity&&reading.period.active.has(polity)){
    $('legendMode').value='accent';
    hiddenPolities.clear();reading.accent=polity;domainStamp++;refresh();
  }
}
axis.onpointerup=e=>{
  if(!dragAxis)return;
  const {moved,btn,scrub}=dragAxis;dragAxis=null;
  hoverYear.hidden=true;
  if(moved){if(scrub)goYear(yearAt(e.clientX));return}
  if(btn)return chooseBand(btn);
  goYear(yearAt(e.clientX));
};
axis.onlostpointercapture=axis.onpointercancel=()=>{dragAxis=null};
axis.onclick=e=>{if(!e.detail&&e.target.closest('button'))chooseBand(e.target.closest('button'))};
axis.onkeydown=e=>{
  const direction={ArrowRight:1,ArrowLeft:-1}[e.key];
  if(direction)goYear(reading.period.year-direction);
  else if(e.key==='+'||e.key==='=')zoomAxis(.65,.5);
  else if(e.key==='-')zoomAxis(1.5,.5);
  else if(e.key==='Home')goYear(eraStart);
  else if(e.key==='End')goYear(eraEnd);
  else return;
  e.preventDefault();
};
$('fold').onclick=()=>{
  const open=$('subaxis').hidden;
  $('subaxis').hidden=!open;
  $('fold').textContent=open?'分期 ▾':'分期 ▴';
  $('fold').setAttribute('aria-expanded',open);
};
$('resetAxis').onclick=()=>{windowYears=allYears;offset=0;drawAxis()};
$('goDate').onsubmit=e=>{
  e.preventDefault();
  const input=$('yearReadout'),y=parseYear(input.value);
  if(y===null||!volumeFor(volumes,y)){
    input.setCustomValidity('请输入前1046年至公元1912年间的年份，如前221或238');
    input.reportValidity();return;
  }
  input.blur();goYear(y);
};
$('yearReadout').oninput=e=>e.target.setCustomValidity('');
$('yearReadout').onfocus=e=>e.target.select();
$('yearReadout').onblur=e=>{e.target.setCustomValidity('');e.target.value=westYear(reading.period.year)};
$('playMode').onchange=()=>{stop();updateControls()};
new ResizeObserver(()=>{if(reading.period)drawAxis()}).observe(axis);
