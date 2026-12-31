// Render the two sides from the same trip data used by the story.
// This script is fetched only when a ticket is requested.
(function(){
'use strict';
const {sin,cos,PI,round,min,max,abs}=Math,TAU=2*PI;
const names=['石家庄铁道大学','长安公园','矢量咖啡','烟雨江南','我们的小家'];
const plans=[
 [
  ['想等铁大下第一场雪，','和你把回去的路，走成两行脚印。'],
  ['从开元楼走到世纪钟，','你把手给我，我的口袋还空着。'],
  ['要是刚好碰上零点，','我想先抱抱你，再说新年快乐。']
 ],
 [
  ['等迎春花开了，去长安公园吧。','放完风筝，我们就找张长椅晒太阳。'],
  ['要是小鸭子又掉队了，','咱俩就在桥上多等它一会儿。'],
  ['你挑一枝喜欢的花，我给你拍照。','我想换一张春天的手机壁纸。']
 ],
 [
  ['在西西弗，还是坐你旁边。','你写你的，我算我的，偶尔抬头看你。'],
  ['把最后一道题留给我讲。','讲不明白的话，下一杯咖啡我请。'],
  ['我把一张纸条夹进你的书里。','等你翻到那一页，我就假装在看书。']
 ],
 [
  ['去江南，挑个落小雨的日子。','带一把伞就够了，我会往你那边偏。'],
  ['想和你坐一次乌篷船。','过桥洞的时候，听雨声忽然停一停。'],
  ['找一间临河的茶楼，坐在窗边。','要是雨还不停，咱们就再住一天。']
 ],
 [
  ['想养一只听得出你脚步声的小狗。','你一到楼下，我俩就去门口等你。'],
  ['吃完晚饭，一起下楼遛狗吧。','一只手牵它，另一只手留给你。'],
  ['想在家里留一个装信的盒子。','每年多一封，等头发白了再一起拆。']
 ]
];
const ink='#253b3c',gold='#e5bb7d',red='#a44330',cream='#ffebc2',soft='#926a4e';
const dress=['#305c66','#608046','#a35b38','#416b80','#b34c39'];
const family={print:'Song, Time, "Songti SC", serif',time:'Time, Georgia, serif',pen:'Hand, TicketPen, WishScript, "Kaiti SC", KaiTi, Song, serif',sign:'Flourish, Hand, Pen, serif'};
const tw=1080,th=1620;
function createSheet(side,data,scale=1.5){
 const canvas=document.createElement('canvas');
 canvas.width=round(scale*tw);canvas.height=round(scale*th);
 const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
 let s=20270101;const ran=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
 const serial='XR  ·  XM   /   '+String(data.id+1).padStart(4,'0');
 function text(str,x,y,size,color=ink,font='print',align='center',bound=1020){
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=size+'px '+family[font];c.fillText(str,x,y,bound)
 }
 function path(points,color,weight=1.7,fill=null){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1]);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(color){c.lineWidth=weight;c.strokeStyle=color;c.stroke()}
 }
 function arc(x,y,r,color,width=1.8,fill=null,b=0,e=TAU){
  c.beginPath();c.arc(x,y,r,b,e);
  if(fill){c.fillStyle=fill;c.fill()}
  if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 }
 function box(x,y,w,h,fill,stroke=null,width=1.4,r=0){
  c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function glow(x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');box(x-r,y-r,r*2,r*2,g)
 }
 function star(x,y,r,fill){
  path([x,y-r,x+r*.24,y-r*.21,x+r*.8,y,x+r*.23,y+r*.2,x,y+r,x-r*.2,y+r*.23,x-r*.78,y,x-r*.2,y-r*.24],null,0,fill)
 }
 function gradient(y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
 }
 function turn(x,y,a,fn){
  c.save();c.translate(x,y);c.rotate(a);fn();c.restore()
 }
 function keyline(x,y,w,h,col){
  box(x,y,w,h,null,col,2);
  for(let m of [1,-1])for(let n of [1,-1]){
   c.save();c.translate(x+(1-m)*w/2,y+(1-n)*h/2);c.scale(m,n);
   path([0,30,11,30,11,11,30,11,30,0],col);
   arc(20,20,2.6,null,0,col);c.restore()
  }
 }
 function plane(x,y,sz,a,color){
  turn(x,y,a,()=>{c.scale(sz,sz);path([-38,-23,37,0,-22,-2],null,0,color);
   path([-22,0,38,0,-19,8,-22,18],null,0,'#c47f46');path([-32,22,-13,19,37,0],null,0,color)})
 }
 function perforate(y,n=21){
  c.save();c.setLineDash([9,9]);path([39,y,1041,y],'#9b704c99',1.9);c.restore();
  for(const x of [0,1080]){
   c.save();c.globalCompositeOperation='destination-out';arc(x,y,n,null,0,'#000');c.restore()
  }
 }
 function texture(){
  c.save();c.globalAlpha=.52;
  for(let i=0;i<23500;i++){
   let x=ran()*tw,y=ran()*th,a=ran()>.52?'#81532628':'#fffbe867';
   box(x,y,ran()*1.1+.34,ran()*1.64+.55,a)
  }
  for(let i=0;i<1100;i++){
   const x=ran()*tw,y=ran()*th,a=ran()*PI,d=ran()**3*14+2;
   path([x,y,x+d*cos(a),y+d*sin(a)],i%3===0?'#47231131':'#ffeedc55',.55)
  }
  c.restore()
 }
 function trainMark(x,y,col,sz){
  turn(x,y,0,()=>{
   c.scale(sz,sz);box(-21,-27,42,44,null,col,3.2,9);box(-14,-17,28,16,null,col,2.4,3);
   for(let j of [-1,1]){
    arc(11*j,8,2.9,null,0,col);path([12*j,17,21*j,29],col,3.4);
    for(let k=0;k<3;k++)path([29*j,-9+k*8,(51-k*6)*j,-9+k*8],col,2.3)
   }
   path([-14,24,14,24],col,2.9);path([-7,-32,7,-32],col,2.7)
  })
 }
 function seal(x,y,lit=false){
  turn(x,y,-.201,()=>{
   c.globalAlpha=.88;
   arc(0,0,72,red,3);arc(0,0,66,red,1.4);arc(0,0,48,red,1.3);
   for(let i=0;i<72;i++){let a=TAU*i/72;path([53*cos(a),53*sin(a),(i%6?57:61)*cos(a),(i%6?57:61)*sin(a)],red,1.36)}
   box(-68,-18,136,36,'#fae7c3',red,1.8,1.6);
   text('2027.01.01',0,1,29,red,'time','center',122);
   text(lit?'满星':'同行',0,-32,20,red);text('留念',0,31,20,red)
  })
 }
 function paws(x,y,color,s){
  turn(x,y,-.34,()=>{c.scale(s,s);arc(0,3,6.7,null,0,color);for(let j=0;j<4;j++){
   const a=(j-1.5)*.72;arc(10*sin(a),-10*cos(a),2.9,null,0,color)
  }})
 }
 function stamp(n,x,y,k){
  const col=dress[n];
  turn(x,y,[-.114,.08,-.05,.123,-.083][n],()=>{
   c.scale(k,k);
   c.lineCap='round';c.lineJoin='round';
   arc(0,0,84,col,3.5);arc(0,0,77,col,1.2);
   for(let j=0;j<36;j++){
    const a=j*TAU/36;if(abs(cos(a))<.56)continue;
    path([70*cos(a),70*sin(a),65*cos(a),65*sin(a)],col,2)
   }
   text('0'+(n+1),0,57,27,col,'time');
   path([-37,54,-18,54],col,1.6);path([37,54,18,54],col,1.6);
   if(n===0){
    box(-15,-23,30,53,null,col,3);path([-22,-23,0,-42,22,-23,-22,-23],col,3);
    star(0,-30,5,col);star(0,-56,5.5,col);
    for(const j of [-1,1]){
     path([j*15,-18,j*41,-18,j*52,-5,j*15,-5],col,3);
     path([j*47,-5,j*47,29],col,3);
     for(let u=0;u<3;u++)path([j*(22+8*u),2,j*(22+8*u),22],col,2.8);
     path([j*6,-15,j*6,23],col,3)
    }
    path([-50,30,50,30],col,3)
   }else if(n===1){
    path([0,-4,-41,-37,-29,-6,-8,6,-16,29,0,18,16,29,8,6,29,-6,41,-37,0,-4],col,3.2);
    path([-37,-32,-16,-2,0,8,16,-2,37,-32],col,2.1);
    path([-10,-13,0,-26,10,-13,0,18,-10,-13],col,2);
    c.beginPath();c.moveTo(0,18);c.bezierCurveTo(18,32,-4,40,18,43);c.strokeStyle=col;c.lineWidth=2;c.stroke();
    for(let j=0;j<5;j++)arc(-33+8*sin(j*TAU/5),22+8*cos(j*TAU/5),4.7,col,2.2)
   }else if(n===2){
    path([-45,5,0,16,45,5,45,28,0,39,-45,28,-45,5],col,3);
    path([0,16,0,37],col,2);path([-39,21,-8,28],col,2);path([8,28,39,21],col,2);
    arc(0,-12,24,col,3,null,0,PI);path([-24,-12,24,-12],col,3);
    arc(27,-3,9,col,3,null,-1.65,1.65);
    for(let j=-1;j<=1;j++){
     c.beginPath();c.moveTo(j*12,-20);c.bezierCurveTo(j*12+10,-29,j*12-11,-31,j*12,-42);c.strokeStyle=col;c.lineWidth=2.3;c.stroke()
    }
   }else if(n===3){
    arc(0,35,26,col,3,null,PI,TAU);arc(0,45,49,col,3,null,PI*1.11,PI*1.89);
    for(let i=-3;i<=3;i++)path([i*13,-3+i*i*2.34,i*13,-14+i*i*2.34],col,2.1);
    path([-48,32,-26,32],col);path([26,32,48,32],col);
    arc(-6,-21,27,col,2.9,null,PI,TAU);path([-33,-21,21,-21],col,3);path([-6,-51,-6,-8],col,3);
    for(let j=0;j<4;j++)path([29+5*j,-37+6*j,26+5*j,-31+6*j],col,1.7)
   }else{
    path([-44,-7,0,-46,44,-7,32,-7,32,29,-32,29,-32,-7,-44,-7],col,3.3);
    path([21,-27,21,-39,30,-39,30,-20],col,3);paws(0,5,col,1.63);
    star(-32,-35,6,col)
   }
  })
 }
 function tear(){
  for(let x=9;x<1080;x+=18){
   c.save();c.globalCompositeOperation='destination-out';arc(x,0,4.3,null,0,'#000');arc(x,th,4.3,null,0,'#000');c.restore()
  }
 }
 function burst(cx,cy,r,base,n){
  glow(cx,cy,r*1.35,base+'39');glow(cx,cy,r*.5,base+'5f');
  for(let j=0;j<n;j++){
   const angle=(j+ran()*.77)*TAU/n,mm=ran(),len=r*(.29+.76*mm**.5);
   const dx=len*cos(angle),dy=len*sin(angle),b=r*.18*mm;
   const col=j%5===0?'#ffecbc':base;
   const f=u=>[cx+dx*u,cy+dy*u+b*u**3];
   let p=f(.12+ran()*.12);
   for(let k=0;k<7;k++){
    let u=(k+1)/7,t=f(.22+.78*u);c.globalAlpha=.24+.64*u;
    path([...p,...t],col,.54+u*1.63);p=t
   }
   c.globalAlpha=.97;arc(...p,1.45+ran()*1.23,null,0,'#fff5c4');
   if(j%5===1)star(...p,ran()*4.3+2,col);
   for(let i=0;i<3;i++){
    const u=1+ran()*.125;c.globalAlpha=.42+ran()*.44;arc(...f(u),ran()*1.6,null,0,col)
   }
  }
  c.globalAlpha=1
 }
 function scene(){
  box(0,0,tw,682,gradient(0,665,['#07182c','#132746','#4f4761','#cf8362']));
  glow(485,513,440,'#ffb46477');
  for(let j=0;j<860;j++){
   const x=ran()*tw,y=ran()*540,sz=.38+ran()**6*2.4;
   c.globalAlpha=ran()*.8+.2;
   if(sz>1.97)star(x,y,sz*1.72,cream);else arc(x,y,sz,null,0,'#ffebc8')
  }
  c.globalAlpha=1;
  burst(64,285,182,'#ffa67d',103);burst(951,282,136,'#f9c483',87);burst(796,413,81,'#f59e84',56);
  for(let j=0;j<3;j++){
   const a=[0,512+j*32];
   for(let m=0;m<152;m++)a.push(m*7.24,436+j*33+22*cos(m*.097+j*1.6)+14*sin(m*.264)+13*ran());
   a.push(1080,656,0,656);path(a,null,0,['#755260','#513c52','#2e3047'][j])
  }
  // The same campus engraving as the opening sky, freshly composed at print resolution.
  let strip=document.createElement('canvas');strip.width=2160;strip.height=1250;
  skyline(strip.getContext('2d'),2160,1250);
  c.drawImage(strip,0,742,2160,488,0,348,1080,244);strip.width=strip.height=1;
  for(let j=0;j<160;j++){let x=ran()*tw,y=499+ran()*81;box(x,y,ran()*4+.9,1+ran()*2,j%3===0?'#fdc569':'#f7e2b6')}
  box(0,562,tw,111,gradient(562,99,['#372938','#152332','#051c29']));
  for(let n=0;n<4;n++){
   const x=-143+n*315,col='#0d3939',rim='#c99858';
   box(x,540,306,93,col,rim,2.1,8);box(x+6,531,294,13,'#3c5152',rim,1.8,6);
   for(let j=0;j<12;j++)path([x+14+j*24,534,x+17+j*24,541],'#d7995b',.8);
   box(x+2,595,302,5,'#e4ad61');box(x+4,607,298,1.25,'#eec372');
   for(let j of [0,1]){
    box(x+13+j*260,552,20,69,col,rim,1.9,3);box(x+17+j*260,558,12,23,'#cc8748',null,1,2)
   }
   for(let j=0;j<8;j++){
    const xx=x+41+j*28;
    box(xx,558,21,28,j===1&&n===2||j===2&&n===2?'#fff7bf':'#ffc673',rim,1.65,2);
    box(xx+1,560,19,7,'#efad61');box(xx+1,573,19,1.27,'#a36c37');
    // A pair of reading lights marks the adjacent seats in the second full carriage.
    if(n===2&&(j===1||j===2)){
     const girl=j===2,col='#4b3132';
     arc(xx+10,573,5.4,null,0,col);
     if(girl){
      box(xx+5,573,11,8,col);arc(xx+14,569,1.8,null,0,cream)
     }
     path([xx+2,586,xx+4,580,xx+9,577,xx+15,578,xx+19,585],null,0,girl?'#94362a':'#20384a');
     glow(xx+10,566,9,'#fff4c985')
    }else if(ran()>.35)path([xx+20,584,xx+19,561,xx+12,578,xx+9,585],null,0,'#b95336aa')
   }
   for(let j of [0,1])for(let k of [-1,1]){
    const u=x+57+j*192+15*k;arc(u,633,10,'#ce995d',2,'#181e29');arc(u,633,3,null,0,'#95613e')
   }
   path([x+28,619,x+279,619],rim,1.6);box(x+305,616,10,7,'#cd9b57')
  }
  for(let j=0;j<3;j++)box(0,644+j*8,tw,j?1:3,'#c58e53');
  for(let j=0;j<130;j++){let x=ran()*tw,y=ran()*123+509;arc(x,y,.55+ran()*1.49,null,0,'#fff0d7bc')}
  trainMark(111,73,gold,.77);text('跨年专列',172,74,32,cream,'print','left');
  text('NO.  G2027',1005,72,37,cream,'time','right');
  text('下一站，和你',540,207,124,cream,'pen','center',668);
  text('2026.12.31    —    2027.01.01',540,318,42,cream,'time');
  c.setLineDash([6,8]);c.lineWidth=2.2;c.strokeStyle='#eece95';c.beginPath();c.moveTo(293,389);c.bezierCurveTo(399,316,473,437,542,387);c.bezierCurveTo(577,362,501,353,538,384);c.bezierCurveTo(590,426,660,386,721,363);c.stroke();c.setLineDash([]);
  plane(737,358,.92,-.38,'#fff1cb');
  star(809,335,11,'#ffe291');keyline(25,24,1030,626,'#f4cf8199')
 }
 function fare(){
  scene();
  keyline(25,703,1030,352,'#986c446e');
  text('石家庄铁道大学',261,783,53,ink,'print','center',404);
  text('我们的未来',828,783,56,ink,'print','center',368);
  text('G2027',550,755,38,red,'time');
  path([486,798,628,798,605,784],red,3);
  text('始发  ·  北京时间 00:00 开',261,853,29,soft);
  text('终到  ·  往后的每一年',828,853,29,soft);
  path([72,898,1008,898],'#986c4480');
  text('双人票',151,948,34,red);
  text('01 车厢',151,999,29,soft);
  for(let i=0;i<2;i++){
   const x=309+i*361;
   path([x-41,930,x-41,1010],'#986c447e');
   text(i?'小荣':'小苗',x+60,951,42,ink);text(i?'邻座':'靠窗',x+60,1003,28,soft);
   text(i?'01B':'01A',x+217,974,72,ink,'time')
  }
  perforate(1083);
  const caption=data.hidden?'心愿已寄往星空':'第 '+String(data.id+1).padStart(2,'0')+' 颗心愿';
  text(caption,540,1143,32,red);
  for(const u of [-1,1]){
   path([540+u*162,1143,540+u*401,1143],'#ae855c99');
   star(540+u*163,1143,10,red)
  }
  const lines=[];
  if(data.hidden)lines.push('愿望留在星星里。','靠窗的位置，一直给你留着。');
  else{
   let line='';c.font='51px '+family.pen;
   for(const ch of chars(data.value.replace(/\s+/g,' ').trim())){
    if(line&&c.measureText(line+ch).width>884&&!/[，。！？、…：；]/.test(ch)){lines.push(line);line=''}
    line+=ch
   }
   if(line)lines.push(line)
  }
  const gap=min(62,191/max(lines.length,1));
  lines.forEach((l,i)=>text(l,540,1272+(i-(lines.length-1)/2)*gap,min(58,gap*.90),ink,'pen','center',924));
  turn(501,1433,-.038,()=>text('小苗，我喜欢你！',0,0,85,red,'sign','center',660));
  seal(920,1449,data.full);
  path([61,1518,784,1518],'#9264456e');
  for(let x=68;x<469;){const w=ran()*5+1;box(x,1544,w,36,ink);x+=w+ran()*5+1}
  text(serial,507,1563,35,ink,'time','left',335);
  paws(924,1566,'#754424aa',.91);paws(953,1542,'#754424aa',.89);
 }
 function promises(){
  keyline(25,28,1030,1565,'#855d44a1');
  trainMark(106,92,red,.76);text('G2027   /   01',170,94,36,red,'time','left');
  text(serial,1006,94,35,soft,'time','right');
  text('和你约好的五件事',540,190,83,ink,'pen','center',836);
  for(let i=0;i<5;i++){
   const mid=364+i*215,col=dress[i],variant=data.picks[i];
   c.save();c.setLineDash([3,6]);path([72,mid-107,1008,mid-107],'#986c4480');c.restore();
   stamp(i,165,mid,.99);
   text(i===2?'西西弗书店 · 矢量咖啡':names[i],295,mid-57,36,col,'print','left');
   for(let j=0;j<3;j++)arc(920+j*30,mid-59,6.8,col,1.6,j===variant?col:null);
   const pair=plans[i][variant];
   pair.forEach((line,j)=>text(line,292,mid+5+55*j,46,ink,'pen','left',715))
  }
  perforate(1349);
  text('各挺枝干凌云起，共承风雨向阳生。',466,1421,42,ink,'pen','center',770);
  if(data.full){
   for(let i=0;i<15;i++)star(97+i*24,1520,8.7,red)
  }else{
   text('有效期  ·  往后的每一年',292,1516,31,soft,'print','center',402)
  }
  turn(684,1515,-.077,()=>text('小荣',0,0,74,red,'sign'));
  seal(920,1483,data.full)
 }
 box(0,0,tw,th,gradient(0,th,['#f6dfb5','#fff2d6','#ffedc8','#f9e0b9']));
 if(side)promises();else fare();
 texture();tear();return canvas
}
window.railPrint={createSheet,names,plans}
})();
