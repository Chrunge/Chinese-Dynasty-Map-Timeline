function stop(){
  clearTimeout(reading.clock);reading.clock=null;
  $('play').setAttribute('aria-label','播放史事');$('play').title='播放史事';
  $('play').querySelector('path').setAttribute('d','M7 4L20 12L7 20Z');
}
$('previous').onclick=()=>stepTime(-1);
$('next').onclick=()=>stepTime(1);
$('play').onclick=async()=>{
  if(reading.clock)return stop();
  closeDetail();
  if(reading.mode==='modern')setMode('compare');
  const annual=$('playMode').value==='years';
  if(!stepTarget(1,annual))await goYear(eraStart);
  $('play').setAttribute('aria-label','暂停播放');$('play').title='暂停播放';
  $('play').querySelector('path').setAttribute('d','M6 4h4v16H6zM14 4h4v16h-4z');
  const tick=async()=>{
    const token=reading.clock;
    if(!await stepTime(1,true)||reading.clock!==token)return;
    if(!stepTarget(1,annual))return stop();
    reading.clock=setTimeout(tick,annual?750:3700);
  };
  reading.clock=setTimeout(tick,annual?750:3700);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
for(const el of [map,document.querySelector('header'),$('reader')]){
  el.addEventListener('pointerdown',stop);
  el.addEventListener('keydown',stop);
}
map.addEventListener('wheel',stop);
