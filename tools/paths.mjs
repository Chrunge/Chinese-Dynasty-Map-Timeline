// Store signed relative SVG coordinates in 5-bit chunks, two markers for M and Z.
// ASCII 40..103 requires no escaping beyond JSON.stringify. No coordinate rounding.
export function packPath(path){
  const encoded=path.replace(/M|Z|l|,| |-?\d+/g,token=>{
    if(token==='M')return '{';
    if(token==='Z')return '}';
    if(token==='l'||token===','||token===' ')return '';
    const n=Number(token);
    let v=n<0?-2*n-1:n*2,result='';
    while(v>=32){result+=String.fromCharCode(72+(v&31));v>>>=5}
    return result+String.fromCharCode(40+v);
  });
  if(unpackPath(encoded)!==path)throw Error('地图路径回读不一致');
  return encoded;
}
export function unpackPath(encoded){
  let path='',count=0,value=0,shift=0;
  for(let i=0;i<encoded.length;i++){
    const digit=encoded.charCodeAt(i)-40;
    if(digit>=64){path+=digit===83?'M':'Z';count=0;continue}
    value|=(digit&31)<<shift;
    if(digit>=32){shift+=5;continue}
    path+=count===0?'':count%2?',':count===2?'l':' ';
    path+=(value&1)?-((value+1)>>1):value>>1;
    count++;value=shift=0;
  }
  return path;
}
