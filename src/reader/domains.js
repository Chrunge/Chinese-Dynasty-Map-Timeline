function domainGuide(){
  return '<h3>疆域与设治</h3><p>实线是据教学形势图概绘的分界，相邻地区共用一条边。点划线只画原图所见的局部疆界，短虚线圈出大致区域，斜纹标出争夺地。方形为治所，菱形为军政管理，三角为羁縻，空心方框为周边势力，空心圆为交往。点标记可查依据。</p>'+
    '<p>底图坐标和轮廓由本项目概绘。图录的年份是本图选取的展示时段，机构存续时间见各条说明。留白处未绘，不能据此推算疆域面积。</p>';
}
function domainSummary(){
  if(!reading.book.domains)return '';
  const title=mapLayers.entries.map(r=>r.name).join('、');
  const note=mapLayers.entries.some(r=>['map','line'].includes(r.kind))?'实线或点划线 · 形势图概绘':
    mapLayers.entries.some(r=>r.areas.length)?'短虚线 · 地区概略':'标记 · 地望参照';
  return '<div class="domainPanel"><button id="domainDetails">疆域与设治 · '+(title?'查依据':'本卷图录')+' →</button>'+
    (title?'<button id="domainOverview">看全图</button><small>'+note+'<br>'+title+'</small>':'<small>查看本卷有资料的年份</small>')+'</div>';
}
function domainDate(r){
  return r.start===r.end?westYear(r.start):westRange(r);
}
function openDomains(selected){
  readerHost.stop();
  const table=mapLayers.table||reading.book.domains;
  const visible=mapLayers.entries;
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
