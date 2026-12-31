'use strict';
const $=id=>document.getElementById(id), body=document.body, TAU=Math.PI*2;
const {sin,cos,PI,min,max,pow,abs,round,floor,random}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),pick=a=>a[floor(random()*a.length)];
function seed(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
let W,H,dpr,flat,mode='start',station=0,world,beat=0,autoBurst=0,shot=0;
const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const sky=$('sky').getContext('2d'),orb=$('orbit').getContext('2d'),lights=$('glitter').getContext('2d'),town=$('town').getContext('2d'),show=$('show').getContext('2d'),clouds=$('clouds').getContext('2d');
// Start every pass in backing pixels. No inherited scale, opacity or additive
// blending can survive a rotation, a previous animation or a display change.
function freshSurface(c,w=W,h=H,hard=false){
 const el=c.canvas;
 if(hard && c.reset)c.reset();
 else{
  if(hard)el.width=el.width;
  c.setTransform(1,0,0,1,0,0);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  c.clearRect(0,0,el.width,el.height);
  c.beginPath()
 }
 c.setTransform(el.width/Math.max(1,w),0,0,el.height/Math.max(1,h),0,0)
}
function fit(ctx,w=W,h=H,d=dpr){
 w=Math.max(1,w);h=Math.max(1,h);
 const el=ctx.canvas,ratio=min(d,4096/Math.max(w,h));
 const pw=max(1,round(w*ratio)),ph=max(1,round(h*ratio));
 if(el.width!==pw||el.height!==ph){el.width=pw;el.height=ph}
 else if(ctx.reset)ctx.reset();
 else el.width=pw;
 ctx.setTransform(el.width/w,0,0,el.height/h,0,0)
}
function radial(ctx,x,y,rx,ry,c,a=1){
 if(rx<=0||ry<=0||a<=0||!Number.isFinite(x+y+rx+ry+a))return;
 a=min(1,a);
 if((ctx.canvas.id==='glitter'||ctx.canvas.id==='show'||ctx.canvas.id==='light'||ctx.canvas.id==='curtain')&&Number.isFinite(rx+ry)){
  let bitmap=shimmerCache.get(c);
  if(!bitmap){
   bitmap=document.createElement('canvas');bitmap.width=bitmap.height=96;
   const b=bitmap.getContext('2d'),g=b.createRadialGradient(48,48,0,48,48,48);
   g.addColorStop(0,c);g.addColorStop(.32,c+'85');g.addColorStop(1,c+'00');
   b.fillStyle=g;b.fillRect(0,0,96,96);shimmerCache.set(c,bitmap)
  }
  const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*a;ctx.drawImage(bitmap,x-rx,y-ry,2*rx,2*ry);ctx.globalAlpha=alpha;return
 }
 ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.globalAlpha*=a;
 let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,c);g.addColorStop(.32,c+'85');g.addColorStop(1,c+'00');
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function star(ctx,x,y,r,c,glow=true){
 if(glow)radial(ctx,x,y,r*2.4,r*2.4,c,.32);
 ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();
 ctx.moveTo(0,-r*1.25);for(let i=0;i<4;i++){ctx.quadraticCurveTo(r*.09,-r*.1,r*.94,0);ctx.rotate(PI/2)}ctx.closePath();ctx.fill();ctx.restore()
}
// Static artwork is drawn once at each change of light. Only the train,
// the birds and a handful of highlights are painted again during the trip.
let signalLights=[],shimmerCache=new Map();
function starsAcross(c,wide=false){
 const r=seed(7759),scale=min(1600,W),cy=wide?.2:.34;
 c.save();
 for(let i=0;i<53;i++){
  const u=(i+.5)/53;
  const x=W*u,y=H*(cy-.183*u+.071*cos(u*4.8));
  const tint=i<27?'#5ca9e8':'#8e73de';
  radial(c,x,y,scale*(.04+.14*r()),H*(.046+.053*r()),tint,wide?.026:.016);
 }
 for(let j=0;j<min(4000,600+W*1.51);j++){
  const u=r(),x=W*u,y=H*(cy-.183*u+.071*cos(u*4.8)+.101*(r()+r()+r()-1.5));
  c.globalAlpha=.06+r()*.54;
  c.fillStyle=j%3?'#c5dcff':'#ffdbb1';
  c.fillRect(x,y,r()**5*1.41+.36,r()*.84+.47)
 }
 c.restore()
}
function farCity(c,id,y,s){
 const rand=seed(id*200+12);
 const buildings=[['#536087','#333f64'],['#91aeae','#6f9393'],['#74465c','#48334a'],[],['#914852','#643845']][id];
 const night=id!==1;
 c.save();
 for(let layer=0;layer<2;layer++){
  const base=y+layer*.063*H;
  for(let x=-6*s;x<W;){
   const w=s*(9+rand()*25),h=s*(10+rand()**1.72*(layer===0?88:58)),glass=rand()>.62;
   const crown=base-h;
   c.fillStyle=buildings[layer];c.globalAlpha=night?.94:.62;
   c.fillRect(x,crown,w+1,h+H*.37);
   c.fillRect(x+w*.15,crown-4*s,w*.66,5*s);
   if(glass){
    c.fillRect(x+w*.29,crown-9*s,w*.42,6*s);
    c.fillRect(x+w*.5,crown-17*s,1*s,14*s);
    if(night){c.fillStyle='#ff9277';c.fillRect(x+w*.5,crown-18*s,1.8*s,2*s)}
   }
   for(let i=0;i<w-5*s;i+=5*s)for(let j=4*s;j<h;j+=7*s){
    if(rand()<.45)continue;
    c.globalAlpha=night?.23+rand()*.66:.25;
    c.fillStyle=night?(rand()<.75?'#ffc184':'#ffe8c0'):'#fffce8';
    c.fillRect(x+2.1*s+i,crown+j,s*(glass?3.6:2.2),s*2.96);
    if(night&&rand()<.038)signalLights.push([x+i+2*s,crown+j])
   }
   x+=w+rand()*3*s
  }
 }
 c.restore()
}
function sunset(c){
 const id=station,d=min(W,H),s=clamp(d/628,.62,1.62),r=d*(id===1?.073:id===2?.086:.066);
 const x=W*([.824,.787,.225,.776,.18][id]),y=H*[.267,.332,.374,.262,.283][id];
 const rand=seed(1234+id);
 signalLights=[];
 c.save();
 if(id===0||id===4)starsAcross(c);
 radial(c,x,y,r*5.92,r*4.81,id===3?'#fff5d9':id===0?'#aab5f1':'#ffcc79',id===3?.54:.44);
 radial(c,x,y,r*2.11,r*2.11,id===3?'#ffeedc':'#ffda9c',.52);
 c.fillStyle=id===3?'#fcf0cfb5':'#ffefcc';
 c.beginPath();
 if(id===0||id===4){
  c.save();c.translate(x,y);c.rotate(id===0?.52:-.51);if(id===4)c.scale(-1,1);
  c.moveTo(0,-r);c.arc(0,0,r,-PI/2,PI/2,true);
  c.bezierCurveTo(-.686*r,r*.55,-.686*r,-r*.55,0,-r);c.fill();c.restore()
 }else{
  const sun=c.createLinearGradient(x,y-r,x,y+r);
  sun.addColorStop(0,id===3?'#fff6dbc2':'#fffbea');sun.addColorStop(1,id===1?'#fff2af91':'#ffd394b2');
  c.fillStyle=sun;c.arc(x,y,r,0,TAU);c.fill()
 }
 // Thin layers of cloud catch the last sunlight.
 for(let i=0;i<44;i++){
  const cx=rand()*W,cy=H*(.225+rand()*.291),s=d*(.044+.181*rand()),h=s*(.008+.039*rand());
  c.fillStyle=['#dfb7c4','#f2f6dd','#ffb679','#fffce7','#ffbf97'][id];
  c.globalAlpha=.058+rand()*.147;c.beginPath();
  c.moveTo(cx-s,cy);c.quadraticCurveTo(cx-s*.39,cy-h*1.2,cx-s*.25,cy-h*.78);
  c.bezierCurveTo(cx-s*.06,cy-2.51*h,cx+s*.132,cy-1.07*h,cx+s*.303,cy-h*.6);
  c.lineTo(cx+s,cy);c.fill()
 }
 c.globalAlpha=1;
 if(id===1){
  for(let j=0;j<7;j++){
   let length=r*(2+j*1.09),left=x-length*.39;
   let g=c.createLinearGradient(x,y,left,y+length);
   g.addColorStop(0,'#fffbe228');g.addColorStop(.97,'#fffad500');c.fillStyle=g;
   c.beginPath();c.moveTo(x,y);c.lineTo(x-(.1+j*.28)*length,y+length);
   c.lineTo(x-(.156+j*.31)*length,y+length);c.fill()
  }
 }
 c.restore()
}
function inkTown(c,base,s){
 const r=seed(2037);
 c.save();
 for(let k=0;k<2;k++){
  const y=base+k*.094*H;
  for(let x=-22;x<W;){
   const w=(24+r()*68)*s,h=(14+24*r())*s,t=y-h;
   c.globalAlpha=.56+.12*k;c.fillStyle=k?'#659092':'#9eb4a6';
   c.fillRect(x,t,w+2,h+H*.08);
   c.fillStyle=k?'#284b5b':'#436675';
   c.beginPath();c.moveTo(x-4*s,t+s);c.lineTo(x+6*s,t-8*s);c.lineTo(x+w-9*s,t-8*s);c.lineTo(x+w+5*s,t+s);c.fill();
   c.fillStyle=k?'#799999':'#b6c9b7';
   const m=x+w-10*s;c.fillRect(m,t-8*s,8*s,10*s);
   c.fillRect(m+3*s,t-11*s,3*s,4*s);
   for(let j=x+6*s;j<x+w-6*s;j+=9*s){
    c.fillStyle=r()<.42?'#eab376':'#426271';c.fillRect(j,t+6*s,5*s,7*s)
   }
   x+=w+1
  }
 }
 // A distant pavilion above a curtain of rain.
 const x=.14*W,y=base-26*s;
 c.translate(x,y);c.scale(s,s);c.globalAlpha=.48;c.fillStyle='#365665';
 c.fillRect(-11,-18,22,22);c.fillRect(-1,-73,2,38);
 for(let j=0;j<4;j++){
  let h=-16-12*j,w=27-j*4;
  c.fillRect(-w*.42,h-11,.84*w,12);
  c.beginPath();c.moveTo(-w,h-4);c.quadraticCurveTo(-w*.66,h,0,h-13);
  c.quadraticCurveTo(w*.66,h,w,h-4);c.quadraticCurveTo(w*.63,h+4,0,h+3);
  c.quadraticCurveTo(-w*.63,h+4,-w,h-4);c.fill()
 }
 c.restore()
}
function horizons(){
 const c=clouds,n=station,s=clamp(min(W,H)/608,.57,1.52),rand=seed(4510+n);
 c.clearRect(0,0,W,H);
 if(mode!=='story')return;
 c.save();
 if(n===3){wetHills();inkTown(c,H*.512,s)}
 else{
  if(n===4||n===1||n===0){
   for(let k=0;k<3;k++){
    const y=H*(.412+.069*k);
    c.fillStyle=(n===0?['#616484','#58597e','#494d73']:n===4?['#ab5868','#87465c','#68334a']:['#98bdad','#80ae99','#5f897f'])[k];
    c.globalAlpha=.76;c.beginPath();c.moveTo(-1,H);
    for(let j=0;j<=213;j++){
     const u=j/213,t=y+H*(.025*sin(u*9+k*3)+.015*cos(u*31-k*4)+.006*rand()+.053*sin(PI*u));
     c.lineTo(W*u,t)
    }
    c.lineTo(W+1,H);c.fill()
   }
  }
  c.globalAlpha=1;farCity(c,n,H*(n===2?.563:.575),s)
 }
 // Layered cut-paper silhouettes and a lit railway viaduct at the edge.
 if(n!==2){
  for(let j=0;j<2;j++){
   const extent=n===1?.56:.615;
   for(let x=-12*s;x<W+12*s;){
    let y=H*(extent+.052*j+.028*sin(7*x/W+3*j)),h=s*(14+rand()*56);
    c.fillStyle=[['#313b5b','#252945'],['#527d68','#365e56'],[],['#315b60','#2c505c'],['#673349','#44253a']][n][j];
    if(n===1||n===3){
     c.beginPath();c.arc(x,y,h*.34,0,TAU);c.fill();
     c.fillRect(x-7*s,y,17*s,H*.3)
    }else{
     c.beginPath();c.moveTo(x,y-h);c.lineTo(x-.245*h,y+.1*h);c.lineTo(x+.245*h,y+.1*h);c.fill();
     c.fillRect(x-6*s,y,14*s,H*.26)
    }
    x+=s*(3.54+rand()*5)
   }
  }
 }
 if(n===0||n===2){
  const y=H*.602;
  c.fillStyle=n===0?'#222542':'#3b2034';c.fillRect(0,y+1,W,6*s);
  for(let x=s*18;x<W;x+=s*82){
   c.fillRect(x,y,7*s,H*.342);
   c.beginPath();c.moveTo(x-10*s,y);c.lineTo(x+18*s,y);c.lineTo(x+4*s,y+19*s);c.fill()
  }
 }
 c.restore();
 const g=c.createLinearGradient(0,H*.49,0,H*.921);
 g.addColorStop(0,'#10102700');g.addColorStop(.438,['#171d3999','#234447bc','#3c1b2da1','#153746a1','#2a173296'][n]);g.addColorStop(1,palettes[n][4]);
 c.fillStyle=g;c.fillRect(0,H*.49,W,H*.52);
 // Grounding shadow with a much smaller compositing cost than blurring WebGL.
 radial(c,W*(flat?.276:.5),H*(flat?.918:.736),min(W,H)*.359,H*.053,'#090913',.54)
}
// A five-stop trail of light. Each station gets its own matching sky.
function movingScenery(c,t){
 const n=station,s=clamp(min(W,H)/608,.57,1.52);
 const v=typeof view==='undefined'?0:(view?.amount||0);
 c.save();
 // Lit windows and passing train use exactly the viaduct's parallax.
 c.save();
 c.translate(shiftX+W*.50,shiftY+H*.49);c.scale(1.12,1.12);c.translate(-W*.50,-H*.49);
 if(n===0||n===2||n===4){
  c.fillStyle='#ffebb7';
  let i=0;
  for(const [x,y] of signalLights){
   c.globalAlpha=.45+.43*sin(t*2.58+i++*3.17);
   c.fillRect(x,y,s*2.26,s*2.9)
  }
 }
 if((n===0||n===2)&&v<1){
  // A local service passes beyond the campus. It glides between layers
  // of the scene and drops out of view as the traveller reaches the ground.
  const x=((t*.131+(n===2?.77:.28))%1)*(W+372*s)-96*s;
  c.save();c.globalAlpha=.91*(1-v);c.translate(x,H*.602);c.scale(s,s);
  c.fillStyle='#f6b568';c.fillRect(-245,-1,262,1.26);
  for(let i=0;i<4;i++){
   c.save();c.translate(-59*i,0);
   c.fillStyle='#292a40';c.strokeStyle='#e59d7d';c.lineWidth=.8;
   c.beginPath();c.moveTo(-57,0);c.lineTo(-57,-13);c.lineTo(-51,-16);c.lineTo(-6,-16);
   c.lineTo(i?0:9,-7);c.lineTo(i?0:9,0);c.closePath();c.fill();c.stroke();
   c.fillStyle='#ffdb93';c.fillRect(-53,-5,51,1);
   for(let j=0;j<7;j++){
    c.fillStyle=j===i?'#945d55':'#ffdf9b';c.fillRect(-52+7*j,-12,5,5)
   }
   c.restore()
  }
  radial(c,12,-5,68,9,'#ff854e',.65);star(c,10,-5,3,'#fff7db');c.restore()
 }
 c.restore();
 if(n===1||n===3){
  // Gliding swallows. Each wing flexes first at the shoulder, then at the tip.
  const nBirds=n===1?6:4;
  const f=(t*.065+(n===1?.189:.592))%1;
  for(let j=0;j<nBirds;j++){
   const a=j*2.91+t*.95;
   const x=(W+s*358)*f-s*(61+j*38)+s*6*sin(a),y=H*(.276+.029*cos(t*.67+.42*j))+(j%2?9:-9)*s*j;
   const d=(.825-.059*j)*s*(1+.17*sin(t*.82));
   c.save();c.translate(x,y);c.rotate(-.12+.12*cos(a));c.scale(d,d);
   const w=-6.48*(.45+.55*cos(t*1.32+j))*sin(t*6.7+j)+1.74;
   c.globalAlpha=(n===3?.55:.72)*(1-.38*v);c.fillStyle='#182c42';
   c.beginPath();c.moveTo(-7,4);c.lineTo(-3,1);c.quadraticCurveTo(-8,w,-14,w-3);
   c.quadraticCurveTo(-6,w-2.47,-1,-.35);c.lineTo(1.54,-1.58);c.lineTo(3.5,-1.26);
   c.quadraticCurveTo(7,w-5.5,14,w-5);c.quadraticCurveTo(8,w-4,4,0);
   c.lineTo(6,.54);c.quadraticCurveTo(1.17,1.98,-2,1.38);c.lineTo(-4,5);c.lineTo(-4.7,2);c.fill();
   c.restore()
  }
 }
 if(n===1||n===2){
  // Slow light across distant clouds or evening sun on the cafe walls.
  for(let j=0;j<3;j++){
   const f=(.08+j*.31+t*(.007+j*.002))%1;
   c.globalAlpha=.12-.037*j;
   radial(c,W*(f*1.52-.26),H*(.31-.042*j),W*.26,H*.018,j?'#ffffdb':'#fff9dd')
  }
 }
 if(n===4){
  const near=clamp((min(W,H)/540),.67,1.31);
  for(let j=0;j<9;j++){
   const a=j*4.7+t*.5,b=(j*.273+t*.044)%1;
   const x=W*(.11+((j*.347)%1)*.79)+near*20*sin(a),y=H*(.68-.61*b);
   c.save();c.translate(x,y);c.scale(near,near);c.rotate(.18*sin(a));
   const r=3.9+j*.67;c.globalAlpha=.91*sin(b*PI);
   radial(c,0,0,r*3.9,r*4.1,'#ff8e48',.59);
   c.fillStyle='#ff9259';c.beginPath();c.moveTo(-r*.74,-r);c.quadraticCurveTo(0,-1.37*r,r*.74,-r);
   c.lineTo(.47*r,.91*r);c.lineTo(-.47*r,.91*r);c.closePath();c.fill();
   c.fillStyle='#ffdf8b';c.fillRect(-r*.39,-.11*r,r*.78,r*.81);
   c.fillStyle='#fff7c5';c.fillRect(-r*.13,.27*r,r*.26,r*.44);c.restore()
  }
 }
 c.restore()
}
function ribbon(c,t){
 if(mode==='letter')return;
 const duration=mode==='wish'?13:9.3;
 const f=(t%duration)/duration,sz=min(W,H);
 const pos=u=>[W*(.013+1.22*u-.15),H*(.202+.087*cos(u*5.7)-.074*u)];
 const [x,y]=pos(f);
 c.save();
 c.lineWidth=.865;
 let a=0;
 for(let j=1;j<=24;j++){
  const p=f-j*.008; if(p<0)break;
  const [u,v]=pos(p),[xx,yy]=pos(p+.008);
  c.strokeStyle='#e5c18d';c.globalAlpha=(1-j/25)*.61;
  c.beginPath();c.moveTo(xx,yy);c.lineTo(u,v);c.stroke();
  if(j%4===0)star(c,u,v,sz*.0029,'#ffdba1',false);
  if(j===1)a=Math.atan2(y-v,x-u)
 }
 c.globalAlpha=.81;c.translate(x,y);c.rotate(a);const k=clamp(sz/617,.55,1.25);
 c.scale(k,k);radial(c,-4,0,42,29,'#ffbe76',.39);
 c.fillStyle='#fff5d6';c.beginPath();c.moveTo(-18,-9);c.lineTo(16,0);c.lineTo(-7,2);c.fill();
 c.fillStyle='#df9354';c.beginPath();c.moveTo(-7,2);c.lineTo(16,0);c.lineTo(-5,10);c.fill();
 c.fillStyle='#ffe2a5';c.beginPath();c.moveTo(16,0);c.lineTo(-13,8);c.lineTo(-4,2);c.fill();
 c.restore()
}

const palettes=[['#060914','#18254a','#62537b','#2c2954','#070918'],['#20465a','#85c1d4','#f8f3d5','#acc6a0','#233d3b'],['#0c1418','#253739','#c38150','#51292a','#100d17'],['#091822','#396273','#98bab2','#446d74','#061a26'],['#100d1b','#32213c','#95516a','#412434','#100b18']];
let stars=[],rings=[],drift=0;
window.addEventListener('pointermove',e=>{
 if(mode==='story'&&!quiet)drift=clamp(e.clientX/W-.5,-.5,.5)
},{passive:true});
function paintSky(){
 const rand=seed(191);stars=[];let warm=mode!='story';
 let g=sky.createLinearGradient(0,0,0,H);
 const colors=warm?['#020305','#050608','#0b0b10','#0a0a0d','#030406']:[
 ['#080e2b','#223764','#9e809b','#3b4270','#090d24'],
 ['#164766','#70bbca','#ffeac6','#8eb08f','#122a38'],
 ['#131529','#493759','#f8956c','#924649','#190f22'],
 ['#203b50','#7fadb0','#dfe0be','#508384','#132734'],
 ['#160f2e','#593552','#ef876b','#6d3e50','#180f27']
 ][station];
 [0,.32,.56,.71,1].forEach((v,i)=>g.addColorStop(v,colors[i]));sky.fillStyle=g;sky.fillRect(0,0,W,H);
 if(mode==='wish'){
  radial(sky,W*.5,H*.35,W*.92,H*.63,'#173b72',.54);
  radial(sky,W*.78,H*.29,W*.54,H*.32,'#665482',.31);
  radial(sky,W*.23,H*.71,W*.43,H*.42,'#364780',.25)
 }
 if(warm){radial(sky,W*.49,H*.43,W*.49,H*.43,'#2a1c10',.23);radial(sky,W*.49,H*.96,W*.58,H*.18,'#492916',.21)}
 else{
  sunset(sky);
  if(station>0&&station<4)return
 }
 if(mode==='wish'||mode==='start')starsAcross(sky,true);
 for(let i=0;i<min(2300,W*H/840);i++){
  let x=rand()*W,y=rand()*H,size=rand()**5*1.18+.27;
  let a=(.21+rand()*.8)*(y>H*.84?.3:1)*(warm?.82:.95);
  sky.globalAlpha=a;sky.fillStyle=rand()>.28?'#ffe0a9':'#d4dfff';
  if(size>1.25&&i%3===0)stars.push([x,y,size*(rand()*3+1.5),rand()*7]);
  else {sky.beginPath();sky.arc(x,y,size*.62,0,TAU);sky.fill()}
 }
 sky.globalAlpha=1;
 if(warm){
 for(let [px,py,s] of [[.188,.24,4],[.79,.193,2.6],[.82,.58,4.5],[.13,.626,2.5],[.624,.115,2.5],[.31,.701,3],[.885,.33,2.8]]){
  stars.push([px*W,py*H,s,rand()*8]);
 }
 for(let [x,y,l] of [[.13,.38,.1],[.92,.2,.14],[.76,.73,.052],[.38,.095,.048]]){
  const xx=x*W,yy=y*H,len=l*min(1200,W);
  const g=sky.createLinearGradient(xx,yy,xx+len,yy-len*.55);g.addColorStop(0,'#ffd8a7ae');g.addColorStop(1,'#b2814800');
  sky.strokeStyle=g;sky.lineWidth=.68;sky.beginPath();sky.moveTo(xx,yy);sky.lineTo(xx+len,yy-len*.55);sky.stroke();star(sky,xx,yy,1.9,'#ffe8cc')
 }}
 // Tiny luminous granules scattered across the horizon.
 for(let i=0;i<min(4500,W*H/135);i++){
  let x=rand()*W,y=H*(.84+.066*(rand()+rand()+rand()-1.5)+.044*sin(x/W*TAU*1.5));
  sky.globalAlpha=.4*rand();sky.fillStyle='#ffcc87';sky.fillRect(x,y,rand()*1.1,rand()*1.1)
 }
 sky.globalAlpha=1
}
function drawOrbit(){
 let w=$('orbit').clientWidth,h=$('orbit').clientHeight;
 if(!w||!h)return;fit(orb,w,h);let rand=seed(23);
 orb.translate(w*.5,h*.493);orb.rotate(-.19);
 let a=w*.422,b=h*.198;
 for(let i=0;i<4;i++){
  orb.beginPath();orb.ellipse(0,0,a*(1-.018*i),b*(1+.04*i),i*.023,-PI,PI);
  orb.lineWidth=i===0?.82:.42;orb.strokeStyle=i===0?'#f9c97989':'#d6aa6045';orb.stroke()
 }
 orb.globalCompositeOperation='destination-out';
 // Let the orbit slip behind the numbers on its far side.
 orb.save();orb.rotate(.19);
 let g=orb.createLinearGradient(0,-h*.24,0,.05*h);
 g.addColorStop(0,'#0008');g.addColorStop(.1,'#000');g.addColorStop(.78,'#000');g.addColorStop(1,'#0000');
 orb.fillStyle=g;orb.fillRect(-w*.272,-h*.236,w*.545,h*.29);orb.restore();orb.globalCompositeOperation='source-over';
 for(let i=0;i<1650;i++){
  const t=rand()*TAU,jitter=(rand()+rand()+rand()-1.5)*h*(rand()**3*.115+.014);
  if(sin(t)<-.6&&abs(cos(t))<.63)continue;
  let x=(a+jitter)*cos(t),y=(b+jitter)*sin(t);orb.globalAlpha=rand()**2*.9;
  orb.fillStyle=rand()>.5?'#ffdda0':'#fff3d0';orb.beginPath();orb.arc(x,y,.18+rand()**3*1.13,0,TAU);orb.fill()
 }
 orb.globalAlpha=1;
 for(let [t,r,f] of [[.2,1,1],[2.74,.88,1],[3.35,.42,1],[1.26,.39,1.08],[.91,.3,.92],[2.25,.34,1.04],[5.74,.5,1.04]]){
  let x=a*cos(t)*f,y=b*sin(t)*f;orb.save();orb.translate(x,y);orb.rotate(.19);
  let size=r*min(13.5,w*.024);radial(orb,0,0,size*3,size*3,'#ffba57',.29);star(orb,0,0,size,'#fff1c8');orb.restore()
 }
}
function skyline(c=town,W=window.innerWidth,H=window.innerHeight){
 let R=seed(771),s=min(W/1050,H*.00096),wide=W/s,base=H-max(53,H*.084);
 c.clearRect(0,0,W,H);c.save();c.translate(W/2,base);c.scale(s,s);
 const gold='#d5a56b',dark='#09090c',amber='#ffcc7b',dim='#916840';
 const line=(pts,color=gold,alpha=.77,lw=1.15)=>{c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=lw;c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()};
 function rect(x,y,w,h,col=dark,stroke=dim,a=.8){c.globalAlpha=a;c.fillStyle=col;c.fillRect(x,y,w,h);if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.strokeRect(x,y,w,h)}}
 function disk(x,y,r,col,a=1){c.globalAlpha=a;c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
 function glow(x,y,r){c.globalAlpha=1;radial(c,x,y,r,r,'#ffaf43',.47);disk(x,y,r/7,'#fff1bb')}
 function pine(x,y,h){
  line([x,y,x,y-h],dim,.8);
  for(let i=0;i<14;i++){let a=h*(i+1)/18;line([x-a*.34,y-h+a*1.22,x,y-h+a*.82,x+a*.34,y-h+a*1.22],i%3?dim:gold,.48,1.4)}
 }
 // A continuous copper engraving: distant blocks, poplars, the old hall,
 // school gate, clock and a small train easing across the bridge.
 for(let x=-wide/2-40;x<wide/2;){
   let h=R()**2*69+15,w=16+R()*36;rect(x,-h,w,h,'#141014','#7c532c',.36);
   for(let a=4;a<w-3;a+=6)for(let b=5;b<h-2;b+=8)if(R()<.55)rect(x+a,-h+b,2.4,3.7,amber,null,.09+R()*.45);
   x+=w+R()*4
 }
 for(let i=0;i<wide/13;i++){let x=(R()-.5)*wide;if(abs(x)>130)pine(x,0,18+R()*61)}
 function hall(x,y){
  rect(x-140,y-57,280,55,dark,gold);
  for(let i=-13;i<=13;i++)for(let j=0;j<3;j++)rect(x+10*i-2,y-49+j*16,4,9,amber,null,.09+R()*.7);
  for(let i=-14;i<=14;i+=3)line([x+i*10,y-58,x+i*10,y],dim,.65);
  line([x-146,y-58,x-117,y-81,x+117,y-81,x+146,y-58,x-146,y-58]);
  line([x-144,y-55,x+144,y-55]);for(let i=-114;i<=114;i+=6)line([x+i,y-80,x+i*1.13,y-58],dim,.64);
  rect(x-20,y-105,40,105,dark,gold,1);
  for(let i=-12;i<=12;i+=8){rect(x+i-2,y-78,4,55,amber,dim,.55);line([x+i-1,y-80,x+i-1,y-21])}
  line([x-25,y-103,x,y-126,x+25,y-103,x-25,y-103]);line([x-25,y-99,x+25,y-99]);
  let p=[];for(let i=0;i<=10;i++){let r=i%2?3:7;p.push(x+sin(i*PI/5)*r,y-111-cos(i*PI/5)*r)}line(p,amber,1);
 }
 hall(-375,-6);
 const gx=-101;rect(gx-108,-67,216,16,dark,gold,1);
 for(let x of [-102,-66,61,95]){rect(gx+x,-51,9,51,dark,gold,1);line([gx+x+4,-49,gx+x+4,0],dim)}
 rect(gx-75,-79,150,25,dark,gold,1);c.font='18px Pen,serif';c.textAlign='center';c.fillStyle='#edc187';c.fillText('石 家 庄 铁 道 大 学',gx,-61);
 for(let i of [-52,-43,42,51])line([gx+i,-80,gx+i,-100,gx+i+9,-96,gx+i,-92],gold);
 const k=93;rect(k-14,-115,28,115,dark,gold);rect(k-5,-80,10,80,'#090911',dim,.89);rect(k-17,-114,34,34,dark,gold,1);
 disk(k,-97,14,'#ebc188',.78);disk(k,-97,12.5,dark);line([k-8,-105,k,-97,k+7,-102],amber,1,2);
 for(let i=-13;i<=13;i+=6)line([k+i,-115,k+i,-130+abs(i)*.65],gold,.8,2);
 line([k-22,-122,k+21,-122]);star(c,k,-139,5,'#ffd999');
 for(let i of [-184,-145,23,50,139,492])pine(i,0,38+R()*41);
 let ax=410;for(let x of [ax,ax+147]){line([x-12,-25,x-5,-156,x+6,-156,x+10,-25],gold,.85,2.2);line([x-10,-105,x+9,-105],gold);
 for(let i=1;i<=6;i++)for(let sign of [-1,1])line([x+sign*5,-153+i*7,x+sign*(10+i*12),-27],gold,.64);glow(x,-160,9)}
 for(let i=190;i<wide/2+12;i+=55)rect(i,-27,6,26,dark,dim,.94);
 rect(162,-28,wide/2-162,6,dark,gold,.95);
 for(let j=0;j<3;j++){
 let x=174+j*101;rect(x,-58,96,29,'#0d0d11',gold,1);line([x,-58,x+6,-63,x+90,-63,x+96,-58],gold,.9);
 for(let k=0;k<9;k++)rect(x+6+k*10,-53,6,10,'#ffd184',null,.3+.54*R());line([x,-38,x+95,-38],gold)
 }
 glow(174,-51,14);
 for(let x of [-305,-225,12,160,520,-526]){
  line([x,0,x,-57,x+8,-62,x+16,-61],gold,.8,1.8);glow(x+16,-58,19)
 }
 for(let j=0;j<4;j++)line([-wide/2,j*3,wide/2,j*3],gold,.8-j*.19);
 for(let i=0;i<wide*.65;i++){let x=(R()-.5)*wide,y=R()**2*41;line([x,y+10,x+R()*11,y+10],amber,R()*.38*(1-y/41),1.2)}
 c.restore();c.save();c.globalCompositeOperation='destination-in';const grad=c.createLinearGradient(0,H*.76,0,H);grad.addColorStop(0,'#0007');grad.addColorStop(.65,'#000e');grad.addColorStop(.99,'#0000');c.fillStyle=grad;c.fillRect(0,0,W,H);c.restore()
}
function resize(){
 W=max(1,window.innerWidth);H=max(1,window.innerHeight);monitorDpr=window.devicePixelRatio||1;flat=H<=530&&W/H>=1.2;
 dpr=min(2.25,window.devicePixelRatio||1,Math.sqrt(3600000/(W*H)));
 for(let c of [sky,lights,show,town,clouds]){
  const cap=c===lights?1.34:c===clouds?1.48:c===sky?1.54:1.87;
  fit(c,W,H,min(cap,dpr,Math.sqrt((c===show?1970000:1480000)/(W*H))))
 }
 paintSky();horizons();skyline();drawOrbit();world?.resize(W,H,dpr,flat);
}
// CSS size and monitor density can change independently, for example when
// a desktop window is moved to a different display.
let queuedResize=0,monitorDpr=0;
function syncDisplay(force=false){
 const w=window.innerWidth,h=window.innerHeight,d=window.devicePixelRatio||1;
 if(w<2||h<2)return;
 if(!force&&w===W&&h===H&&monitorDpr===d)return;
 resize();
 if(mode==='wish')layoutWish();
 if(mode==='story'){
  paintAt=renderAt=0;
  if(!view&&world)refreshPins(world.render(sceneClock,!quiet))
 }
}
function scheduleScreen(){
 if(queuedResize)return;
 queuedResize=requestAnimationFrame(()=>{queuedResize=0;syncDisplay(true)})
}
window.addEventListener('resize',scheduleScreen,{passive:true});
window.addEventListener('fullscreenchange',scheduleScreen);
window.addEventListener('pageshow',e=>{if(e.persisted)scheduleScreen()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleScreen()});
for(const el of document.querySelectorAll('canvas'))el.addEventListener('contextrestored',scheduleScreen);
let sparks=[],shells=[],flares=[],fall=[],lanterns=[],meteors=[];
const colors=['#ffb06c','#f5d9ac','#f88a99','#9edbff','#bdadff','#ffc95f','#ffadbc','#78ffd8'];
function launch(x,y,type=0,scale=1,instant=false){
 let xx=clamp(x,6,W-6),yy=clamp(y,12,H-10);
 let c=pick(colors);if(type===1)c='#ff778d';if(type===2)c='#ffd37a';
 shells.push({x:xx,y:yy,start:x+(random()-.5)*min(W*.36,240),c,type,scale,duration:quiet||instant?.05:.27+.24*(1-yy/H),age:0})
}
function explode(s){
 const {x,y,c,type}=s;let size=min(258,min(W,H)*(.217+.078*random()))*s.scale;
 let n=quiet?36:W<650?164:241;
 let blink=random()>.52,c2=type===1?'#ffb598':pick(colors);
 flares.push({x,y,c,r:size,age:0});
 for(let i=0;i<n;i++){
  let a=i*TAU*.618,r=pow(random(),.36),dx=cos(a)*r,dy=sin(a)*r;
  if(type===1&&i<n*.8){
    a=TAU*i/(n*.8);dx=sin(a)**3;dy=-(13*cos(a)-5*cos(a*2)-2*cos(a*3)-cos(4*a))/16;
    dx+=(random()-.5)*.04;dy+=(random()-.5)*.04
  }else if(type===2&&i%3){r=.89+random()*.12;dx=cos(a)*r;dy=sin(a)*r}
  const hue=i%8===0?'#fff9d6':i%4===1?(type===2?'#ffbb67':c2):c;
  sparks.push({x,y,dx:dx*size,dy:dy*size,vy:.055*size,life:.94+random()*.99,c:hue,age:0,sw:random()*1.42+.48,blink:blink&&i%2});
 }
 if(sparks.length>2200)sparks.splice(0,sparks.length-2200)
}
let trailCleared=false;
function fireworks(dt){
 if(!sparks.length&&!shells.length&&!flares.length&&!blossoms.length){if(!trailCleared)freshSurface(show);trailCleared=true;return}trailCleared=false;
 let c=show;freshSurface(c);c.globalCompositeOperation='lighter';
 shells=shells.filter(s=>{
  s.age+=dt;if(s.age>=s.duration){explode(s);return false}
  let u=1-(1-s.age/s.duration)**1.8,x=s.start+(s.x-s.start)*u,y=H+(s.y-H)*u;
  for(let i=0;i<28;i++){
   c.globalAlpha=(1-i/28)*.95;c.fillStyle=s.c;c.fillRect(x+i*(s.start-s.x)/185+random()*2,y+i*3,random()*2.5,random()*4)
  }c.globalAlpha=1;star(c,x,y,6,'#ffe7b4');return true
 });
 flares=flares.filter(s=>{
  s.age+=dt;if(s.age>1.2)return false;
  radial(c,s.x,s.y,s.r*1.2,s.r*1.2,s.c,.17*(1-s.age/1.2));if(s.age<.27)radial(c,s.x,s.y,s.r*.46,s.r*.46,s.c,(1-s.age/.27)*.65);return true
 });
 sparks=sparks.filter(p=>{
   p.age+=dt;let t=p.age,u=t/p.life;if(u>=1)return false;
   let f=1-Math.exp(-3.26*t),x=p.x+p.dx*f,y=p.y+p.dy*f+p.vy*t*t;
   let alpha=min(1,(1-u)*1.67)*(p.blink&&u>.54&&random()>.68?.13:1);
   c.strokeStyle=p.c;c.fillStyle=p.c;
   c.lineWidth=p.sw*(1.1-u*.54);
   c.globalAlpha=alpha*.9;
   c.beginPath();c.moveTo(x,y);
   for(let j=1;j<6;j++){
     let l=max(0,t-(.032+t*.033)*j),b=1-Math.exp(-3.26*l),xx=p.x+p.dx*b,yy=p.y+p.dy*b+p.vy*l*l;
     c.lineTo(xx,yy);if(j===2||j===5){c.stroke();c.beginPath();c.moveTo(xx,yy);c.globalAlpha*=.33}
   }
   c.globalAlpha=alpha;c.fillRect(x-1,y-1,p.sw+.8,p.sw+.8);
   if(p.sw>1.63&&random()>.3){c.globalAlpha=alpha*.21;c.fillRect(x-2,y-2,4,4);if(u<.7&&random()>.7)star(c,x,y,2.1,'#fff3c3',false)}
   return true
 });c.globalAlpha=1;c.globalCompositeOperation='source-over'
}
// In the water town the star field gives way to distant wet hills.
function wetHills(){
 const rand=seed(707);
 for(let l=0;l<5;l++){
  let y=H*(.328+l*.077);
  let g=clouds.createLinearGradient(0,y-.1*H,0,y+.17*H);
  g.addColorStop(0,['#779e9e','#668f93','#3f717a','#32565f','#173b49'][l]);g.addColorStop(1,'#25415400');
  clouds.fillStyle=g;clouds.globalAlpha=.32+l*.105;
  clouds.beginPath();clouds.moveTo(0,H);
  for(let j=0;j<=396;j++){
   let u=j/396;
   let a=.026*sin(j*.043-l*4.6)+.023*sin(u*13+l*.9)+.007*cos(u*58-3*l)+.019*sin(u*9.42);
   clouds.lineTo(W*u,y+H*(a+.004*rand()+.084*sin(PI*u)-.099*abs(2*u-1)))
  }
  clouds.lineTo(W,H);clouds.closePath();clouds.fill();
 }
 clouds.globalAlpha=1
}
function waterMist(t,c){
 for(let j=0;j<(lean?3:7);j++){
  let x=W*(.5+.53*sin(j*2.174+t*(.016+j*.004)));
  let y=H*(.331+j*.045+.014*cos(j+t*.23));
  radial(c,x,y,W*(.47+.09*j),H*(.045+.004*j),'#e0eedb',.21)
 }
}
function weather(t){
 // Rain shares the foreground canvas with reflections. It is already
 // transparent at the start of each frame, including on orientation changes.
 const c=$('light').getContext('2d');
 let rain=station===3,inside=view?view.amount:0;
 if(mode!=='story'||quiet||!rain)return;
 c.save();
 if(rain){
  const num=min(lean?86:223,round(W*H/(lean?5300:2920))),breeze=sin(t*.434)*.042-.097;
  for(let j=0;j<3;j++){
   c.strokeStyle=['#d9f3ff46','#e0f6ff40','#effdff38'][j];
   c.lineWidth=.51+.176*j;c.beginPath();
   for(let i=0;i<num-j*12;i++){
    let speed=(.58+(i%15)*.021+.284*j),l=(5+j*3.7)*(1+.24*sin(i*21));
    let y=((i*.79573+.321*j+t*speed)%1)*(H+27)-20;
    let x=((i*7.129+sin(i*391.6)+2.4*j+1)%1)*(W+125)+y*breeze;
    c.moveTo(x,y);c.lineTo(x+l*breeze,y+l)
   }
   c.stroke()
  }
  if(!lean&&!world.simple&&inside>.15){
   radial(c,W*.32,H*.31,W*.72,H*.54,'#bdd5cc',.139*inside);
   radial(c,W*.95,H*.53,W*.59,H*.34,'#97bdc3',.12*inside)
  }
 }
 c.restore()
}

function atmosphere(t,dt){
 let c=lights;freshSurface(c);
 if(mode==='story'){
  if(station===2&&view?.amount===1&&lean)return;
  if(world?.simple)return;
  if(station===3)waterMist(quiet?0:sceneClock,c);
  movingScenery(c,quiet?0:sceneClock);
  if(station===3)return
 }else if(!quiet&&mode==='start'&&beat&&!prelude)ribbon(c,(performance.now()-beat)/1000)

 for(let [x,y,r,a] of stars){
  c.globalAlpha=quiet?.74:.53+.41*sin(t*1.84+a);star(c,x,y,r,'#ffe2aa')
 }
 c.globalAlpha=1;
 if(mode==='story'&&(station===1||station===2))meteors.length=0;
 else if(!quiet&&random()<dt*.36)meteors.push({x:W*random()*1.25,y:H*random()*.44,a:0});
 meteors=meteors.filter(m=>{m.a+=dt*.9;if(m.a>=1)return false;let l=min(W*.35,355),x=m.x-l*m.a,y=m.y+l*m.a*.47;c.globalAlpha=sin(m.a*PI)*.72;let g=c.createLinearGradient(x,y,x+98,y-46);g.addColorStop(0,'#fff8d9');g.addColorStop(1,'#f4cd7800');c.strokeStyle=g;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+98,y-46);c.stroke();star(c,x,y,2,'#ffeec5');return true});
 c.globalAlpha=1;
 if(mode==='story'&&station!==2&&!quiet){
  if(fall.length<min(lean?71:138,W*H/3250)&&random()<.75)fall.push({x:random()*W,y:random()*H,r:random()**2*2.8+.8,a:random()*TAU});
  for(let p of fall){p.y+=dt*(p.r*(station===0?11:5)+4)*(station>1?-1:1);p.x+=dt*(13*sin(p.a+t+p.r)+(station===1?10:3));
    if(p.y>H+5)p.y=-5;if(p.y< -6)p.y=H;if(p.x>W+6)p.x=-6;if(p.x< -7)p.x=W;
    c.globalAlpha=(.3+.26*sin(p.a+t*.8))*min(1,p.y/(H*.15));c.fillStyle=['#fff6ed','#fff6da','#ffedce','#abcfc5','#ffdb80'][station];
    c.beginPath();c.ellipse(p.x,p.y,p.r,p.r*(station===1?.45:1),t*1.7+p.a,0,TAU);c.fill()
  }c.globalAlpha=1
 }
 lanterns=lanterns.filter(l=>{l.y-=dt*l.v;l.x+=sin(t+l.a)*dt*8;
  let r=l.r;c.save();c.translate(l.x,l.y);c.rotate(.12*sin(t+l.a));radial(c,0,0,r*4,r*4,'#ff9233',.42);let g=c.createLinearGradient(0,-r,0,r);g.addColorStop(0,'#ff7545');g.addColorStop(.84,'#ffc45d');g.addColorStop(1,'#fff5be');c.fillStyle=g;c.beginPath();c.moveTo(-r*.7,-r*.96);c.quadraticCurveTo(0,-r*1.24,r*.7,-r*.96);c.lineTo(r*.53,r);c.lineTo(-r*.53,r);c.closePath();c.fill();c.restore();return l.y>-100})
}
function init(){
 resize();window.nextStop?.prepare(0);document.fonts.ready.then(()=>{skyline();drawOrbit()});
}
init();atmosphere(0,0)

// Edit the trip here. Each stop has three tiny discoveries, in model order.
const stops=[
 {name:'铁大的第一场雪',place:'石家庄铁道大学',line:'想和你在铁大等一场雪。|手冷的话，分你一半衣兜。',notes:[
 ['铁道兵号','听，铁道兵号要发车了。|靠窗的位置给你，我坐你旁边。'],
 ['世纪钟','世纪钟走到零点了。|新年的第一秒，我想抱抱你。'],
 ['开元楼','等雪落满开元楼的屋顶，|我们绕远一点，再多走一会儿。']]},
 {name:'陪你逛长安公园',place:'石家庄 · 长安公园',line:'等迎春花开了，去长安公园吧。|沿湖走一圈，走累了就坐一会儿。',notes:[
 ['燕子风筝','风筝线给你，我帮你举着。|等你跑起来，我就松手。'],
 ['跟着小鸭走','你说最后那只游得好慢。|咱们就在这儿，等它追上来吧。'],
 ['迎春花','你站在花旁边，别动。|好了，这张我要拿来当壁纸。']]},
 {name:'坐在你身边自习',place:'西西弗书店 · 矢量咖啡',line:'还是去矢量咖啡吧。|两杯喝的，两个挨着的座位。',notes:[
 ['桌上的灯','灯往中间挪一点。|这样你的草稿纸也亮堂了。'],
 ['摊开的书','今天的最后一道题，|等我们都写完了，互相讲一遍吧。'],
 ['书里的纸条','翻到下一页看看。|我在书里藏了一句「小苗，我喜欢你！」']]},

 {name:'烟雨入江南',place:'烟雨江南',line:'小苗，我们去江南吧。|挑个落小雨的日子，只带一把伞。',notes:[
 ['桥上的红伞','伞再往你那边偏一点。|我这边？只湿了半边肩膀。'],
 ['乌篷船','坐上乌篷船，听雨落在船篷上。|过桥洞的时候，你记得低头呀。'],
 ['临河茶楼','挑个临河的窗边坐下，点一壶茶。|要是雨一直下，我们就多住一天。']]},
 {name:'留一盏灯，等你回家',place:'我们的家',line:'想和你有个小家，再养一只小狗。|傍晚我们牵着手，陪它慢慢逛。',notes:[
 ['小屋的灯','我们轮流做饭，另一个人洗碗。|谁都不想动的晚上，就一起点外卖。'],
 ['信箱','以后每过一年，我都想给你写封信。|攒满一盒，等头发白了再一起拆。'],
 ['小狗','钥匙才转了半圈，它就跑来接你。|我也想，只是跑得没它快。']]}
];

let memory=stops.map(()=>[false,false,false]),pressed=stops.map(()=>[false,false,false]),buttons=[],blossoms=[],queue=[],drag=null,lastClick=0,muted=false,pausing=false;
const music=$('music'); music.volume=.72;
function syncAudio(){let on=!music.paused;$('audio').setAttribute('aria-pressed',String(on));$('audio').setAttribute('aria-label',on?'关闭音乐':'打开音乐')}
function playMusic(){if(!muted)music.play().catch(()=>syncAudio())}
music.addEventListener('playing',syncAudio);music.addEventListener('pause',syncAudio);
$('audio').onclick=()=>{if(music.paused){muted=false;playMusic()}else{muted=true;music.pause()}};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){pausing=!music.paused;if(pausing)music.pause()}
 else if(pausing){pausing=false;playMusic()}
});
function later(ms,fn){queue.push(setTimeout(fn,ms))}
function resetTimers(){queue.forEach(clearTimeout);queue=[];blossoms=[];lanterns=[];autoBurst=0}
function setMode(m){
 if(mode==='wish')clearAirmail();
 if(mailAnimation)cancelAnimationFrame(mailAnimation);mailAnimation=0;postDrag=null;
 if(prelude)finishPrelude();overview();fingers.clear();
 mode=body.dataset.mode=m;
 for(let [id,key] of [['opening','start'],['mini','story'],['story','story'],['ending','letter'],['wishView','wish']])$(id).hidden=m!==key;
 if(m!=='start')$('hotspots').replaceChildren();
 $('app').style.cursor=m==='story'?'grab':m==='start'?'crosshair':'default';
 sky.canvas.style.transform=clouds.canvas.style.transform='';
 freshSurface(lights,W,H,true);freshSurface(show,W,H,true);
 trailCleared=true;sparks=[];shells=[];flares=[];drift=0;shiftX=shiftY=0;meteors.length=0;
 $('pictureNote').hidden=true;
 paintSky();horizons();fall=[];drag=null;resetTimers()
}
function reanimate(el){el.classList.remove('appear');void el.offsetWidth;el.classList.add('appear')}
function intro(){
 window.nextStop?.prepare(0);setMode('start');$('opening').className='';$('year').setAttribute('aria-label','2026');$('ignite').disabled=false;
 $('toYou').textContent='写给我最喜欢的人';$('toYou').style.opacity=1;
 beat=0;shot=0;sparks=[];shells=[];flares=[];drawOrbit();reanimate($('opening'));startPrelude()
}
function firstFire(x,y){
 if(mode!=='start'||!$('modal').hidden)return;
 let fresh=!beat;
 if(fresh){
  beat=performance.now();$('opening').classList.add('started');$('ignite').disabled=true;
  if(music.paused)playMusic();
  later(quiet?50:680,()=>{$('toYou').style.opacity=0;launch(W*.23,H*.33,2,.95)});
  later(quiet?160:1190,()=>{
   $('year').setAttribute('aria-label','2027');$('opening').classList.add('turned');$('toYou').textContent='和你一起走进';$('toYou').style.opacity=1;
   launch(.768*W,H*.36,1,1.15)
  });
  later(quiet?270:2010,()=>{if(!quiet){launch(.47*W,H*.206,2,1.23);launch(.865*W,H*.52,0,.77)}});
  later(quiet?390:2630,planDeparture)
 }
 launch(x,y,fresh?2:shot%4===2?1:shot%3===0?2:0,fresh?1.2:1);
 if(fresh&&!quiet)later(190,()=>launch(W*.64,H*.23,0,.89));shot++
}
$('ignite').onclick=e=>firstFire(e.detail?e.clientX:W*.5,e.detail?e.clientY:H*.45);
function message(txt){
 let box=$('line');box.replaceChildren();txt.split('|').forEach((part,i)=>{if(i)box.append(document.createElement('br'));box.append(document.createTextNode(part))});reanimate(box)
}
function travel(n){
 if(n<0)return intro();if(n>=stops.length)return envelope();
 if(!body.classList.contains('chiming')){sparks=[];shells=[];flares=[];trailCleared=false}
 station=n;body.dataset.stop=n;setMode('story');
 if(n===4)warmHand();
 const s=stops[n];$('title').textContent=s.name;
 $('route').textContent=s.place;
 $('hint').textContent=n===0?'轻触暂停 · 拖动环顾':'';
 $('pause').textContent='继续旅程';
 message(s.line);
 if(!world){
  try{world=makeWorld($('model'),$('light'))}
  catch(e){
   const model=$('model'),replacement=model.cloneNode(false);model.replaceWith(replacement);
   world=makeWorld(replacement,$('light'),true)
  }
  world.resize(W,H,dpr,flat);world.tune(world.gpu?optimal:.83);if(!world.gpu)lean=true
 }
 world.make(n,pressed[n],true,window.nextStop?.take(n));
 window.nextStop?.prepare(n+1);
 sceneClock=0;samples=slow=fast=deltaSum=0;cooldown=performance.now()+900;
 buttons=s.notes.map(([name],i)=>{
  let b=document.createElement('button');b.className='pin'+(memory[n][i]?' seen':'');b.setAttribute('aria-label',name);b.title=name;
  b.innerHTML=icon('spark');b.onclick=()=>touch(i);$('hotspots').appendChild(b);return b
 });
 refreshPins(world.render(0,!quiet));
 reanimate($('mini'));reanimate($('arrival'));readyIn=n===0?3.25:2.85;
}
function refreshPins(arr){
 const placed=[];
 arr.forEach(([x,y],i)=>{
   const b=buttons[i];x=clamp(x,26,W-26);y=clamp(y,H*(flat?.12:.235),H*(flat?.9:.713));if(station===4&&i===2){x=clamp(x-(pressed[4][2]?19:6),25,W-25);y-=4}
   for(let [a,b] of placed)if(Math.hypot(x-a,y-b)<43){x=clamp(x+(x<a?-41:41),24,W-24);y-=16}
   placed.push([x,y]);b.style.transform='translate('+(x-25.5)+'px,'+(y-25.5)+'px)'
 })
}
function updateHint(){
 const n=memory[station].filter(Boolean).length;
 $('hint').textContent=!n?'拖动旋转 · 点亮星光':n===3?'三颗星都亮了 · 再点可以重温':'已点亮 '+n+' / 3 · 继续找星光'
}
function petals(x,y,type,count){
 for(let i=0;i<count;i++){let a=random()*TAU,v=(random()*.85+.15)*min(W,H)*.33;
  blossoms.push({x,y,type,dx:cos(a)*v,dy:sin(a)*v-66,w:random()*4+2.7,age:0,life:1+random()*1.4,spin:random()*7})
 }
}
const discoveries=[0,0,0,0,0];
function touch(i){
 discoveries[station]=[[0,2,1],[0,1,2],[0,1,2],[0,1,2],[1,2,0]][station][i];
 const m=memory[station],p=pressed[station];m[i]=true;p[i]=!p[i];
 buttons[i].classList.add('seen');message(stops[station].notes[i][1]);updateHint();
 let [x,y]=world.pins[i];
 world.make(station,p,false);
 if(station===0){
  if(i===0)petals(x,y,'light',35);
  if(i===1){launch(W*.27,H*.34,2,1);later(345,()=>launch(W*.77,H*.29,1,1.07));later(710,()=>launch(W*.41,H*.21,0,1))}
  if(i===2){petals(x,y,'snow',80);lantern(6)}
 }else if(station===1){petals(x,y,i===2?'flower':'light',i===2?94:32)}
 else if(station===2){
  petals(x,y,i===2?'heart':'light',i===2?19:32)
 }else if(station===3){petals(x,y,['heart','foam','light'][i],i===0?26:18)}
 else {petals(x,y,i===2?'heart':'light',30);if(i===1)lantern(5)}
}
function drawPetals(dt){
 blossoms=blossoms.filter(p=>{
  p.age+=dt;if(p.age>=p.life)return false;let t=p.age,k=1-Math.exp(-2*t),u=t/p.life;
  const x=p.x+p.dx*k+sin(t*6+p.spin)*10,y=p.y+p.dy*k+(p.type==='heart'?-52:52)*t*t;
  show.save();show.translate(x,y);show.globalAlpha=min(1,(1-u)*2.5);show.rotate(p.type==='heart'?sin(t+p.spin)*.5:t*3+p.spin);
  let r=p.w;
  if(p.type==='heart'){
   show.fillStyle='#ff8f99';show.beginPath();show.moveTo(0,r);show.bezierCurveTo(r*2,-.32*r,r*.8,-r*1.4,0,-r*.58);show.bezierCurveTo(-r*.8,-r*1.4,-r*2,-.32*r,0,r);show.fill()
  }else if(p.type==='light')star(show,0,0,r,'#ffde91');
  else {show.fillStyle=p.type==='flower'?'#ffe02e':'#fffbf1';show.beginPath();show.ellipse(0,0,r,p.type==='flower'?r*.54:r*.8,0,0,TAU);show.fill()}
  show.restore();return true
 })
}
function lantern(count){
 for(let j=0;j<count;j++)lanterns.push({x:W*((random()<.5?.04:.78)+random()*.18),y:H*(1+random()*.43),v:(.108+random()*.115)*H,a:random()*TAU,r:random()*9+5})
}
// Real paper fibres, a little sizing and the odd fleck of wood pulp.
// Generate once and tile the stock. All of the writing remains selectable type.
let havePaper=false;
function paperStock(){
 if(havePaper)return;havePaper=true;
 const c=document.createElement('canvas');c.width=c.height=426;
 const g=c.getContext('2d'),a=g.createImageData(426,426),r=seed(12027);
 for(let i=0;i<a.data.length;i+=4){
  let x=103+119*r()+41*(r()-.5);
  a.data.set([x,x*.91,x*.77,119],i)
 }
 g.putImageData(a,0,0);
 for(let i=0;i<2980;i++){
  let x=r()*426,y=r()*426,d=r()*PI,s=r()**4*19+.7;
  g.strokeStyle=r()<.42?'rgba(74,40,5,'+(.086+.31*r())+')':'rgba(255,255,245,.63)';
  g.lineWidth=.34+r()**5*1.26;
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+s*cos(d+.24)*.55,y+s*sin(d+.24)*.55,x+cos(d)*s,y+sin(d)*s);g.stroke()
 }
 for(let j=0;j<200;j++){
  g.fillStyle=j%2?'#fff9e394':'#4b230b66';
  g.beginPath();g.ellipse(r()*426,r()*426,.45+r(),.52+1.24*r(),PI*r(),0,TAU);g.fill()
 }
 body.style.setProperty('--grain','url("'+c.toDataURL('image/png')+'")')
}
const desk=$('desk'),packet=$('packet'),pocket=$('envelope'),reader=$('reading');
let foldState=0,postDrag=null,mailAnimation=0,postPosition=0,discardTap=false;
function cordAt(q){
 const path=$('rope'),pt=path.getPointAtLength(path.getTotalLength()*(1-q));
 $('spool').style.strokeDasharray=(1-q)+' 2';
 $('cord').style.opacity=clamp((1-q)*13,0,1);
 $('tug').style.left=pt.x/4+'%';$('tug').style.top=pt.y/5.8+'%';
 $('tug').style.opacity=q>.925?0:1
}
function extractAt(q){
 packet.style.setProperty('--lift',q);
 packet.style.setProperty('--rise',-q*60+'%');
 packet.style.setProperty('--drop',q*43+'%')
}
function finishFold(amount,speed){
 if(mailAnimation)return;
 const action=foldState,start=performance.now();
 if(action>1)return;
 function move(now){
  const v=quiet?1:clamp((now-start)/speed,0,1),p=amount+(1-amount)*easing(v);
  if(action===0)cordAt(p);else extractAt(p);
  if(v<1){mailAnimation=requestAnimationFrame(move);return}
  mailAnimation=0;
  if(!action){
   desk.classList.add('unlaced');
   foldState=1;pocket.setAttribute('aria-label','抽出信纸');
   $('postHint').textContent='向上抽出信纸，或轻点展开'
  }else readLetter(false)
 }
 mailAnimation=requestAnimationFrame(move)
}
function readLetter(returning){
 foldState=2;desk.hidden=true;reader.hidden=false;
 $('ending').classList.add('reading');
 reader.scrollTop=returning?postPosition:0;
 winFocus(reader);reanimate(reader);
 if(!quiet&&!returning)lantern(4)
}
function warmHand(){
 // Load the small letter subset before the envelope opens. Further glyphs
 // only load on demand, from the same site, without sending the wish.
 if(!document.fonts?.load)return;
 for(const font of ['Hand','Flourish'])document.fonts.load('24px '+font,'小苗').catch(()=>{})
}
function envelope(returning=false){
 warmHand();
 setMode('letter');paperStock();
 cancelAnimationFrame(mailAnimation);mailAnimation=0;
 foldState=0;postDrag=null;discardTap=false;
 $('ending').classList.remove('reading');
 reader.hidden=true;desk.hidden=false;
 desk.classList.remove('unlaced');extractAt(0);cordAt(0);
 pocket.setAttribute('aria-label','解开信封上的棉线');
 $('postHint').textContent='轻点信封，或拉开棉线';
 $('ending').scrollTop=0;
 if(returning){readLetter(true);return}
 reanimate(desk);if(!quiet)lantern(7);
 winFocus(pocket)
}
pocket.addEventListener('pointerdown',e=>{
 if(mailAnimation||postDrag||e.button!==0)return;
 discardTap=false;
 postDrag={x:e.clientX,y:e.clientY,id:e.pointerId,h:pocket.getBoundingClientRect().height,p:0};
 pocket.setPointerCapture(e.pointerId)
});
pocket.addEventListener('pointermove',e=>{
 const d=postDrag;if(!d||e.pointerId!==d.id||mailAnimation)return;
 let dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(Math.hypot(dx,dy)<6&&!discardTap)return;
 discardTap=true;
 d.p=clamp((foldState?-dy:Math.hypot(dx,dy))/(d.h*.394),0,.97);
 if(foldState)extractAt(d.p);else cordAt(d.p)
});

function releasePost(e){
 const d=postDrag;if(!d||e.pointerId!==d.id)return;postDrag=null;
 if(!discardTap)return;
 if(e.type==='pointercancel'||d.p<.115){
  if(foldState)extractAt(0);else cordAt(0);return
 }
 finishFold(d.p,max(165,(foldState?710:1160)*(1-d.p)))
}
pocket.onpointerup=releasePost;pocket.onpointercancel=releasePost;pocket.onlostpointercapture=releasePost;
pocket.onclick=e=>{
 if(discardTap&&e.detail){discardTap=false;return}
 if(!postDrag&&!mailAnimation)finishFold(0,foldState?880:1360)
};
$('fold').onclick=()=>envelope();
// The card is also the texture on the two wings. No writing leaves the browser.
const air=$('airmail').getContext('2d'),paper=$('wishPaper').getContext('2d');
const pen=$('inkwell'),atlas=$('constellation'),storeKey='train-2027-stars';
const glyphs=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
const chars=s=>glyphs?Array.from(glyphs.segment(s),v=>v.segment):Array.from(s);
const ramp=(x,a,b)=>easing(clamp((x-a)/(b-a),0,1)),lerp=(a,b,t)=>a+(b-a)*t;
let diary=[],chosen=0,flight=null,haloAge=0,skyPoints=[],wishTick=0,paperLayout=null;
try{
 const saved=JSON.parse(localStorage.getItem(storeKey)||'[]');
 if(Array.isArray(saved))diary=saved.filter(w=>typeof w==='string'&&w.trim());
 const legacy=localStorage.getItem('train-2027-wish');
 if(!diary.length&&legacy?.trim())diary.push(legacy.trim())
}catch{}
function allStars(){return memory.every(m=>m.every(Boolean))}
function clearAirmail(){
 flight=null;body.classList.remove('starred','flying');
 $('airNote').classList.remove('show');$('airNote').textContent='';
 atlas.hidden=true;atlas.replaceChildren();skyPoints=[];
 $('wishView').scrollTop=0;freshSurface(air)
}
function inspectWish(){
 postPosition=reader.scrollTop;setMode('wish');chosen=max(diary.length-1,0);
 writeAnother()
}
function writeAnother(){
 clearAirmail();$('form').hidden=false;$('sent').hidden=true;
 $('starBack').hidden=!diary.length;
 $('wishPrivacy').textContent='愿望只保存在这台设备的浏览器里';
 pen.value='';pen.scrollTop=0;checkWish();reanimate($('wishPanel'));layoutWish();
 document.fonts.ready.then(()=>{if(mode==='wish'&&!flight&&!$('form').hidden)drawSheet()})
}
function checkWish(){
 const letters=chars(pen.value);
 if(letters.length>42)pen.value=letters.slice(0,42).join('');
 $('paperCount').textContent=min(42,letters.length)+' / 42';
 pen.setCustomValidity(pen.value.trim()?'':'先写下一个愿望吧。')
}
pen.addEventListener('compositionend',checkWish);
pen.addEventListener('invalid',()=>{$('wishPrivacy').textContent='先写下一个愿望吧。'});
pen.addEventListener('input',()=>{$('wishPrivacy').textContent='愿望只保存在这台设备的浏览器里'});
pen.addEventListener('input',e=>{if(!e.isComposing)checkWish()});
$('oneMore').onclick=writeAnother;
$('starBack').onclick=()=>showWish(chosen,false);
function drawSheet(){
 const w=$('postcard').offsetWidth,h=$('postcard').offsetHeight;
 if(!w||!h)return;
 const c=paper,r=seed(712),x=w*.075,y=h*.24,lh=h*.166;
 fit(c,w,h,max(2,dpr));
 const g=c.createLinearGradient(0,0,w,h);
 for(let [v,color] of [[0,'#eedab7'],[.28,'#fff6de'],[.65,'#f8eacc'],[1,'#f9e1bd']])g.addColorStop(v,color);
 c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let i=0;i<w*h*.24;i++){
  c.fillStyle=i%2?'#824b1711':'#fffdfa77';c.fillRect(r()*w,r()*h,r()*1.2,r()*1.5)
 }
 for(let i=0;i<w*1.5;i++){
  const a=r()*w,b=r()*h;
  c.strokeStyle=i%2?'#ab785322':'#fffef366';c.lineWidth=.52;c.beginPath();c.moveTo(a,b);c.lineTo(a+12*r()-6,b+8*r()-4);c.stroke()
 }
 c.strokeStyle='#b882538f';c.lineWidth=.85;c.strokeRect(6,6,w-12,h-12);
 c.lineWidth=.41;c.strokeRect(9,9,w-18,h-18);
 c.fillStyle='#995338';c.textBaseline='middle';c.font='17px Hand,Song,serif';c.fillText('寄 往   ·   2027',x,.142*h);
 c.strokeStyle='#ac714e70';c.lineWidth=.7;
 for(let i=1;i<=3;i++){
  c.beginPath();c.moveTo(x,y+i*lh);c.lineTo(w-x,y+i*lh);c.stroke()
 }
 // A wing, a tiny loop in the flight path and a vermilion seal.
 c.save();c.translate(x,h*.854);c.scale(w/374,w/374);
 c.beginPath();c.moveTo(1,0);c.bezierCurveTo(26,-12,48,11,58,0);c.bezierCurveTo(67,-12,43,-12,51,0);c.bezierCurveTo(56,7,71,6,84,-3);
 c.strokeStyle='#a26544';c.setLineDash([3,3]);c.lineWidth=1;c.stroke();c.setLineDash([]);
 c.translate(89,-2);c.rotate(-.4);c.fillStyle='#b46443';
 c.beginPath();c.moveTo(-4,-6);c.lineTo(19,0);c.lineTo(-4,8);c.lineTo(0,1);c.closePath();c.fill();
 c.strokeStyle='#fff1d0';c.beginPath();c.moveTo(-2,1);c.lineTo(16,0);c.stroke();c.restore();
 c.save();c.translate(w-x-16,h*.852);c.rotate(-.083);c.strokeStyle=c.fillStyle='#a33c2e';c.lineWidth=1.1;
 c.strokeRect(-18,-10,36,20);c.font='14px Pen,serif';c.fillText('心愿',-14,0);c.restore();
 pen.style.lineHeight=lh+'px';paperLayout={w,h,x,y,lh};
}
function writtenSheet(value){
 const tex=document.createElement('canvas'),c=tex.getContext('2d'),{w,h,x,y,lh}=paperLayout;
 fit(c,w,h,2);c.drawImage(paper.canvas,0,0,w,h);
 c.fillStyle='#866246';c.font='13px Georgia,serif';c.textAlign='right';c.fillText($('paperCount').textContent,w-x,h*.1+12);
 const style=getComputedStyle(pen);
 c.font=style.fontSize+' '+style.fontFamily;
 if('letterSpacing' in c)c.letterSpacing=style.letterSpacing;
 c.textAlign='left';c.textBaseline='middle';c.fillStyle='#492c20';
 const rows=[];let row='';
 for(const ch of chars(value)){
  if(ch==='\n'){rows.push(row);row='';continue}
  if(c.measureText(row+ch).width>w-2*x&&row){rows.push(row);row=''}
  row+=ch
 }
 if(row)rows.push(row);
 if(rows.length>3){rows.length=0;row='';for(const ch of chars(value.replace(/\s+/g,' '))){if(c.measureText(row+ch).width>w-2*x&&row){rows.push(row);row=''}row+=ch}if(row)rows.push(row)}
 const step=min(lh,3*lh/rows.length);
 rows.forEach((line,i)=>c.fillText(line,x,y+step*(.53+i),w-2*x));
 return tex
}
function layoutWish(){
 if(mode!=='wish')return;
 fit(air);
 if(!flight&&!$('form').hidden)drawSheet();
 const span=min(W*.9,566),top=max(91,min(147,H*.158)),depth=max(85,min(H*.21,span*.42));
 const coords=[[.51,.448],[.625,.896],[.848,.738],[.911,.1],[.379,.223],[.223,.239],[.086,.56]];
 skyPoints=coords.map(([a,b])=>[W/2+(a-.5)*span,top+depth*b]);
 $('wishView').style.setProperty('--below-sky',round(top+depth+clamp(H*.053,27,58))+'px');
 for(const b of atlas.children){
  const [x,y]=skyPoints[Number(b.dataset.id)%7];
  b.style.left=x+'px';b.style.top=y+'px'
 }
}

function sendWish(e){
 e.preventDefault();
 if(mode!=='wish'||flight||$('form').hidden)return;
 checkWish();if(!pen.reportValidity())return;
 const value=pen.value.trim(),rect=$('postcard').getBoundingClientRect();
 // Keep the take-off point in screen fractions as the soft keyboard closes.
 flight={elapsed:0,value,id:diary.length,texture:writtenSheet(value),
   x:(rect.x+rect.width/2)/W,y:clamp((rect.y+rect.height/2)/H,.25,.7),w:rect.width,h:rect.height};
 body.classList.add('flying');pen.blur();$('wishView').scrollTop=0;
 layoutWish();wishTick=performance.now();
 $('airNote').textContent='飞吧，去找一颗星。'
}
function finishFlight(){
 const value=flight.value;
 diary.push(value);flight=null;
 try{localStorage.setItem(storeKey,JSON.stringify(diary))}catch{
  $('memoryWarning').hidden=false
 }
 showWish(diary.length-1,true)
}
function showWish(id,newStar){
 chosen=id;haloAge=newStar?.58:0;
 body.classList.remove('flying');body.classList.add('starred');
 $('airNote').classList.remove('show');$('airNote').textContent='';
 $('form').hidden=true;$('sent').hidden=false;$('wishView').scrollTop=0;
 $('medal').hidden=!allStars();if(allStars())$('medal').innerHTML=icon('spark')+'十五颗星都给你'+icon('spark');
 $('wishWords').textContent=diary[id];
 const page=floor(id/7)*7;
 $('starName').textContent='第 '+(id+1)+' 颗心愿 · '+(diary.length===1?'轻触星星':'点星星重读');
 $('sent').querySelector('h1').textContent=diary.length>=page+7?'小苗，北斗亮了':'小苗，星星亮了';
 atlas.hidden=false;atlas.replaceChildren();
 for(let j=page;j<min(page+7,diary.length);j++){
  const b=document.createElement('button');b.dataset.id=j;
  b.setAttribute('aria-label','重读第 '+(j+1)+' 颗心愿');b.setAttribute('aria-pressed',j===id);
  b.onclick=()=>showWish(j,false);atlas.append(b)
 }
 $('oldStars').hidden=!page;$('newStars').hidden=page+7>=diary.length;
 $('oldStars').onclick=()=>showWish(page-1,false);$('newStars').onclick=()=>showWish(page+7,false);
 layoutWish();reanimate($(newStar?'wishPanel':'wishWords'));
 winFocus(atlas.children[id%7])
}
// Map a triangular patch of the original writing paper onto a folding facet.
function patch(c,tex,A,B,C,a,b,d,shade){
 const sx=tex.width,sy=tex.height;
 const dx=B[0]-A[0],dy=B[1]-A[1],ux=C[0]-A[0],uy=C[1]-A[1],det=dx*uy-ux*dy;
 const xx=((b[0]-a[0])*uy-(d[0]-a[0])*dy)/det,xy=((b[1]-a[1])*uy-(d[1]-a[1])*dy)/det;
 const yx=(dx*(d[0]-a[0])-ux*(b[0]-a[0]))/det,yy=(dx*(d[1]-a[1])-ux*(b[1]-a[1]))/det;
 if(abs(xx*yy-yx*xy)<.00004)return;
 c.save();c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.closePath();c.clip();
 c.save();c.transform(xx/sx,xy/sx,yx/sy,yy/sy,a[0]-xx*A[0]-yx*A[1],a[1]-xy*A[0]-yy*A[1]);
 c.drawImage(tex,0,0);c.restore();
 c.fillStyle=shade;c.fill();c.restore()
}
function folded(c,f,phase,bank,w){
 const r=f.h/f.w,theta=PI*ramp(phase,.035,.575),p=ramp(phase,.43,.99);
 const corner=(x,y)=>[x-.5,y*r],nose=[.5+p*.084,-.047*p];
 c.save();c.scale(w,w);
 if(phase<.042){c.drawImage(f.texture,-.5,-r/2,1,r);c.restore();return}
 for(const s of [-1,1]){
  const y=.5*s,k=r/2,h=k*k/(1+k*k),d=.5*s;
  const back=corner(.112*p,y*(1-.09*p)+p*bank*.107),heel=corner(.169*p,d*(.216+.012*p)),ridge=corner(-.033*p,.162*p);
  // Rotate each free corner about its diagonal crease, then close the central valley.
  const turn=1-cos(theta);
  const tip=[.5-h*turn-sin(theta)*.05,s*k*(1-turn/(1+k*k))-k*.41*sin(theta)];
  const R=[1,.5],A=[0,.5+y],B=[0,.5+.108*s],M=[0,.5];
  if(theta<PI-.01)patch(c,f.texture,R,A,[1,.5+y],nose,back,tip,'rgba(108,56,14,'+(.29*sin(theta))+')');
  const warm=s<0?'255,255,245':'255,231,180';
  patch(c,f.texture,R,A,B,nose,back,heel,'rgba('+warm+','+p*.92+')');
  patch(c,f.texture,R,B,M,nose,heel,ridge,'rgba('+(s<0?'132,75,47':'203,150,90')+','+p*.91+')');
  if(p>.004){
   c.save();c.globalAlpha=p;
   c.beginPath();c.moveTo(...nose);c.lineTo(...back);c.lineTo(...heel);c.closePath();
   let g=c.createLinearGradient(back[0],back[1],heel[0],heel[1]);g.addColorStop(0,'#fffef0');g.addColorStop(1,s<0?'#fff8e466':'#ca865e88');
   c.fillStyle=g;c.fill();c.strokeStyle='#fff6d7';c.lineWidth=.0035;c.stroke();
   c.beginPath();c.moveTo(lerp(back[0],heel[0],.11),lerp(back[1],heel[1],.11));c.lineTo(...nose);c.strokeStyle='#bf7147';c.lineWidth=.005;c.stroke();
   c.restore()
  }
 }
 if(p>.05){c.globalAlpha*=p;star(c,-.227,-r*(.229-bank*.07),.033,'#b65136',false)}
 c.restore()
}
function goldStar(c,x,y,r,tilt=0){
 c.save();c.translate(x,y);c.rotate(tilt);
 radial(c,0,0,4.5*r,4.5*r,'#ffba4c',.32);
 radial(c,0,0,2*r,2*r,'#ffe17c',.49);
 const vs=Array.from({length:10},(_,i)=>[sin(i*PI/5)*r*(i%2?.49:1),-cos(i*PI/5)*r*(i%2?.49:1)]);
 for(let i=0;i<10;i++){
  c.fillStyle=['#ffe791','#fffcd3','#fff1a5','#ffba42','#ffd467','#ffad32','#ffda63','#ffba48','#fff3a7','#fffbe1'][i];
  c.beginPath();c.moveTo(0,0);c.lineTo(...vs[i]);c.lineTo(...vs[(i+1)%10]);c.closePath();c.fill()
 }
 c.beginPath();vs.forEach(v=>c.lineTo(...v));c.closePath();c.strokeStyle='#fff3ae';c.lineWidth=min(.94,r/11);c.stroke();c.restore()
}
function drawDipper(t,age,idx,cruise){
 const num=cruise?idx%7:min(diary.length-floor(idx/7)*7,7);
 const c=air;c.save();c.lineWidth=.95;
 for(let [i,j] of [[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6]]){
  const [x,y]=skyPoints[i],[u,v]=skyPoints[j];
  const lit=i<num&&j<num;
  c.setLineDash(lit?[]:[1.4,5]);c.strokeStyle=lit?'#f9cd83ad':'#b1c6ea58';
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 c.setLineDash([]);
 skyPoints.forEach(([x,y],i)=>{
  if(i>=num){star(c,x,y,3.2,'#d2ddfa');return}
  const focus=i===idx%7&& !cruise;
  if(focus){
   radial(c,x,y,min(W*.4,185),113,'#f3bf59',.21);
   const ripple=quiet?.36:(t*.43)%1;
   c.strokeStyle='rgba(255,220,158,'+(1-ripple)*.66+')';c.lineWidth=.87;
   c.beginPath();c.arc(x,y,25+ripple*21,0,TAU);c.stroke();
   for(let j=0;j<7;j++){
    const a=j*2.41+t*.11,l=27+10*(1+cos(j*5.19));
    star(c,x+cos(a)*l,y+sin(a)*l,1.5+.92*sin(t*2+j*13),'#ffedb6')
   }
  }
  const r=focus?clamp(.055*W,18,27):10;
  goldStar(c,x,y,r*(1+.044*sin(3*t+i)+(focus&&!quiet?.3*Math.exp(-age*4)*sin(age*10):0)),.083*sin(t+i))
 });
 c.restore()
}
function trackFlight(q,f){
 const [dx,dy]=skyPoints[f.id%7],launch=[W*.45,H*.66];
 const breadth=min(W,H*1.12),cx=W*.5,sy=min(H*.175,W*.32);
 const loop=[cx+.01*breadth,H*.456];
 const anchors=[
  [launch,[cx+.367*breadth,H*.59],[cx+.456*breadth,H*.46-sy*.54],loop],
  [loop,[cx-.39*breadth,H*.469+sy*.49],[cx-.459*breadth,H*.38],[cx-.231*breadth,H*.34]],
  [[cx-.231*breadth,H*.34],[cx+.04*breadth,H*.261],[dx-(dx>W*.3?1:-1)*.084*breadth,dy+sy*.7],[dx,dy]]
 ];
 const part=clamp(floor(q*3),0,2),a=q*3-part,b=1-a,knots=anchors[part];
 const point=d=>b*b*b*knots[0][d]+3*a*b*b*knots[1][d]+3*b*a*a*knots[2][d]+a*a*a*knots[3][d];
 return [point(0),point(1)]
}
function flyFrame(f,t){
 const c=air,now=f.elapsed,phase=ramp(now,.18,1.84),lift=ramp(now,1.02,2.14);
 const q=clamp((now-2.1)/3.13,0,1),[tx,ty]=skyPoints[f.id%7];
 const glow=ramp(q,.8,1),age=max(0,now-5.23);
 const [px,py]=trackFlight(q,f);
 const x=lerp(f.x*W,px,lift),y=lerp(f.y*H,py,lift)-sin(phase*PI)*min(H*.055,38);
 const scale0=min(f.w,W*.93);
 const width=lerp(scale0,min(W*.355,H*.297,198),ramp(now,.36,2.12))*(1-.78*q)*(1-glow*.9);
 const k=trackFlight(clamp(q+.003,0,1),f),j=trackFlight(clamp(q-.003,0,1),f);
 const course=Math.atan2(k[1]-j[1],k[0]-j[0]);
 const angle=lerp(-.384*phase,course,ramp(q,0,.084))-.125*sin(phase*PI);
 if(now>1.79&&now<4.32)$('airNote').classList.add('show');else $('airNote').classList.remove('show');
 c.save();c.globalAlpha=ramp(now,1.68,3.76);drawDipper(t,0,f.id,true);c.restore();
 radial(c,x,y,width*.91,width*.51,'#ffd480',.194);
 if(q>0){
  c.save();c.globalAlpha=1-ramp(age,.01,.55);c.lineCap='round';
  for(let i=0;i<98;i++){
   const a=q-i*.0055;if(a<=0)break;
   const [x1,y1]=trackFlight(a,f),[x2,y2]=trackFlight(max(0,a-.0058),f),s=1-i/98;
   c.lineWidth=.45+s*1.31;c.strokeStyle='rgba(255,211,129,'+s*s*.9+')';
   c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
   if(i%3!==0){
    let point=(floor(q*220)-i)/220;
    if(point<0)continue;
    let [u,v]=trackFlight(point,f),a=point*9151;
    u+=sin(a*7)*(6+13*(1-s));v+=cos(a)*10+(1-s)*31;
    star(c,u,v,(1.67+1.26*sin(a+t*4))*s,'#ffeab1',i%4===0)
   }
  }c.restore()
 }
 if(q<1){
  c.save();c.translate(x,y);c.rotate(angle);
  c.globalAlpha=1-ramp(q,.936,1);
  folded(c,f,phase,sin(q*PI*5)*.97,width);c.restore()
 }
 if(glow>.02){
  c.save();c.globalAlpha=glow;
  radial(c,tx,ty,170,170,'#ffd171',.66);
  const wave=ramp(age,0,.65);
  if(q===1){
   c.globalAlpha=1-wave;
   for(let i=0;i<47;i++){
    const a=i*2.4,R=17+wave*(54+40*sin(i*77.8)+34);
    star(c,tx+R*cos(a),ty+R*sin(a),1.6+1.4*cos(i),'#ffdf87')
   }
   c.globalAlpha=1
  }
  star(c,tx,ty,clamp(.17*W,50,97)*glow*(1-wave),'#fff5cb');
  goldStar(c,tx,ty,glow*clamp(.055*W,18,27)*(1+.47*sin(PI*wave)),(1-glow)*.81);
  c.restore()
 }
}
function wishFrame(ts,dt){
 if(!$('modal').hidden||!flight&&atlas.hidden)return;
 if(!flight&&ts-wishTick<32)return;
 wishTick=ts;freshSurface(air);
 const t=quiet?0:ts*.001;
 if(flight){
  flight.elapsed+=dt;
  if(flight.elapsed<(quiet?.14:5.83)){if(!quiet)flyFrame(flight,t);return}
  finishFlight()
 }
 haloAge+=dt;drawDipper(t,haloAge,chosen,false)
}
async function souvenir(){
 if(mode!=='wish'||atlas.hidden||!$('modal').hidden||!diary[chosen])return;
 const previous=keptPlans.get(chosen);
 const data={value:diary[chosen],id:chosen,picks:previous?.picks.slice()||discoveries.slice(),hidden:$('conceal').checked,full:allStars()};
 keptPlans.set(chosen,data);
 pass=data;openMap(true);
 readPrint(false);
 $('fare').onclick=()=>flipPrint(false);
 $('promises').onclick=()=>flipPrint(true);
 $('readTicket').onclick=()=>readPrint(!$('keepsake').classList.contains('reading'));
 $('conceal').onchange=()=>{
  if(!pass)return;
  pass.hidden=$('conceal').checked;renderPrint()
 };
 $('imprint').onclick=()=>$('readTicket').click();
 $('printStatus').onclick=()=>{if($('printStatus').classList.contains('retry'))renderPrint()};
 flipPrint(false,true)
}
const keptPlans=new Map();
let pass=null,reverseSide=false,generation=0,pageURL='',pressReady;
function getPrinter(){
 if(window.railPrint)return Promise.resolve(window.railPrint);
 if(!pressReady)pressReady=new Promise((ok,no)=>{
  const js=document.createElement('script');
  js.src='ticket.js?v=2027i';js.onload=()=>window.railPrint?ok(window.railPrint):no(Error('printer'));
  js.onerror=()=>{js.remove();no(Error('load'))};
  document.head.appendChild(js)
 }).catch(e=>{pressReady=null;throw e});
 return pressReady
}
function freePrint(){
 $('savePrint').removeAttribute('href');$('imprint').removeAttribute('src');
 $('savePrint').setAttribute('aria-disabled','true');
 if(pageURL){URL.revokeObjectURL(pageURL);pageURL=''}
 $('printAlt').textContent='';$('paperCopy').style.visibility='hidden';
 $('imprint').alt='纪念车票'
}
function dismissPrint(){
 generation++;pass=null;freePrint();$('stampButtons').replaceChildren()
}
function readPrint(on){
 $('keepsake').classList.toggle('reading',on);
 $('readTicket').setAttribute('aria-pressed',String(on));
 $('readTicket').textContent=on?'看全票':'放大看';
 const p=$('printViewport');
 p.scrollTop=0;p.scrollLeft=(p.scrollWidth-p.clientWidth)/2
}
function flipPrint(back,initial=false){
 if(!pass||!initial&&back===reverseSide)return;
 reverseSide=back;
 $('promises').setAttribute('aria-pressed',String(back));
 $('fare').setAttribute('aria-pressed',String(!back));
 $('privateLabel').hidden=back;$('stampHint').hidden=$('stampButtons').hidden=!back;
 $('savePrint').textContent=back?'保存背面':'保存正面';
 $('savePrint').download=back?'下一站和你-五站之约.png':'下一站和你-双人车票.png';
 if(!initial)readPrint(false);
 renderPrint(initial?'appear':'turn')
}
function addStamps(printer){
 const group=$('stampButtons');
 if(!group.children.length)printer.names.forEach((name,i)=>{
  const b=document.createElement('button');
  b.type='button';b.style.top=(364+i*215)/16.2+'%';
  b.onclick=()=>{
   if(!pass||!reverseSide)return;
   pass.picks[i]=(pass.picks[i]+1)%printer.plans[i].length;
   if(!quiet&&b.animate)b.animate([{transform:'scale(1)'},{transform:'scale(.85)',background:'#d78f594d'},{transform:'scale(1)'}],{duration:380});
   renderPrint('seal')
  };group.appendChild(b)
 });
 [...group.children].forEach((b,i)=>{
  b.setAttribute('aria-label',printer.names[i]+'，换一句约定。现在是第 '+(1+pass.picks[i])+' 句')
 })
}
async function renderPrint(action=''){
 if(!pass)return;
 const ticketGeneration=++generation,data={...pass,picks:pass.picks.slice()},back=reverseSide;
 const ready=()=>ticketGeneration===generation&&!$('modal').hidden&&pass;
 const note=$('printStatus'),sheet=$('paperCopy'),img=$('imprint');
 const updating=action==='seal'&&pageURL;
 if(!updating)freePrint();
 else{$('savePrint').removeAttribute('href');$('savePrint').setAttribute('aria-disabled','true')}
 note.classList.remove('retry');note.textContent=updating?'':'正在印票…';sheet.setAttribute('aria-busy','true');
 try{
  const printer=await getPrinter();
  if(!ready())return;
  if(document.fonts?.load){
   const requests=[['Time','2027'],['Song','铁'],['Hand','小苗'],['Flourish','小苗，我喜欢你！小荣'],['TicketPen','五件事']];
   if(!back&&!data.hidden)requests.push(['WishScript',data.value]);
   await Promise.race([
    Promise.all(requests.map(([font,txt])=>document.fonts.load('56px '+font,txt).catch(()=>{}))),
    new Promise(ok=>setTimeout(ok,2300))
   ])
  }
  if(!ready())return;
  const exportPage=async scale=>{
   const art=printer.createSheet(back,data,scale);
   const blob=await new Promise(done=>art.toBlob(done,'image/png'));
   art.width=art.height=1;
   if(!blob)throw Error('export');
   return blob
  };
  let blob;
  try{blob=await exportPage(1.5)}catch(e){if(!ready())return;blob=await exportPage(1)}
  if(!ready())return;
  const url=URL.createObjectURL(blob);
  let fresh=new Image();
  fresh.src=url;
  if(fresh.decode)await fresh.decode().catch(()=>{});
  if(!ready()){URL.revokeObjectURL(url);return}
  if(pageURL)URL.revokeObjectURL(pageURL);
  pageURL=url;
  img.alt=back?'五站之约，点左边邮戳换一句约定':'小苗和小荣的跨年双人车票';
  img.src=url;$('savePrint').href=url;$('savePrint').removeAttribute('aria-disabled');
  if(back)addStamps(printer);
  $('printAlt').textContent=back?printer.names.map((name,n)=>name+'，'+printer.plans[n][data.picks[n]].join('')).join(' '):
   '2027 年元旦，石家庄铁道大学开往我们的未来。小苗 01A 靠窗，小荣 01B 邻座。'+(data.hidden?'愿望已隐藏。':data.value)+' 小苗，我喜欢你！';
  sheet.style.visibility='visible';sheet.removeAttribute('aria-busy');note.textContent='';
  if(sheet.animate&&!quiet&&action&&action!=='seal'){
   const from=action==='turn'?'perspective(970px) rotateY('+(back?'-68':'68')+'deg)':'translateY(10px)';
   sheet.animate([{opacity:.15,transform:from},{opacity:1,transform:'none'}],{duration:430,easing:'cubic-bezier(.18,.77,.23,1)'})
  }
 }catch(e){
  if(!ready())return;
  freePrint();sheet.removeAttribute('aria-busy');note.textContent='没印好，点这里重新印票';note.classList.add('retry')
 }
}
let lastFocused;
function openMap(save=false){

 $('modal').classList.toggle('collecting',save);
 $('tripCount').textContent='已点亮 '+memory.flat().filter(Boolean).length+' / 15 颗星';
 lastFocused=document.activeElement;$('map').hidden=save;$('keepsake').hidden=!save;$('modal').hidden=false;
 const dest=stops.map(s=>s.place).concat('往后的每一年');$('stations').replaceChildren();
 dest.forEach((s,i)=>{let b=document.createElement('button');let p=i===stops.length?'一封信':memory[i].filter(Boolean).length+' / 3';b.innerHTML='0'+(i+1)+'　'+s+'<span>'+p+'</span>';
 if((mode==='story'&&station===i)||((mode==='letter'||mode==='wish')&&i===stops.length))b.className='current';
 b.onclick=()=>{closeMap();travel(i)};$('stations').appendChild(b)
 });
 $('modal').querySelector('.close').focus({preventScroll:true})
}
function closeMap(){$('modal').hidden=true;if(pass)dismissPrint();$('modal').classList.remove('collecting');if(lastFocused)lastFocused.focus({preventScroll:true})}
$('modal').onclick=e=>{if(e.target===$('modal'))closeMap()};
$('modal').querySelector('.close').onclick=closeMap;
$('next').onclick=()=>travel(station+1);$('prev').onclick=()=>travel(station-1);
$('brand').onclick=()=>openMap();
$('wishOpen').onclick=inspectWish;$('letterBack').onclick=()=>envelope(true);$('form').onsubmit=sendWish;
$('save').onclick=souvenir;
$('again').onclick=$('restart').onclick=()=>{closeMap();intro()};
// Keep the current stop, camera progress, wish and ticket when changing
// renderer. The reduced path omits screen-space blooms, not the 3D scenery.
function togglePicture(){
 if(mode!=='story'||!world||fade)return;
 const simple=!world.simple;
 world.simplify(simple);
 body.classList.toggle('reducedLight',simple);
 $('repair').textContent=simple?'恢复光影':'简化光影';
 $('repair').setAttribute('aria-pressed',String(simple));
 lean=simple||!world.gpu||world.quality<.84;
 fingers.clear();drag=null;drift=shiftX=shiftY=0;
 flares=[];sparks=[];shells=[];blossoms=[];trailCleared=false;
 syncDisplay(true);
 const pts=world.render(sceneClock,!quiet,view);
 if(!view)refreshPins(pts);
 previous=performance.now();samples=slow=fast=deltaSum=badFrames=0;cooldown=previous+1250;
 $('pictureNote').textContent=simple?'已简化光影，旅程进度已保留':'已恢复光影';
 $('pictureNote').hidden=false;
 clearTimeout(pictureTimer);pictureTimer=setTimeout(()=>$('pictureNote').hidden=true,2100)
}
let pictureTimer;
$('repair').onclick=togglePicture;
const fingers=new Map();let span=0;
$('app').addEventListener('pointerdown',e=>{
 if(e.target.closest('button,input,textarea,a,aside')||!$('modal').hidden||e.button!==0)return;
 let x=e.clientX,y=e.clientY;
 if(fade||body.classList.contains('chiming'))return;
 if(mode==='start'){firstFire(x,y);return}
 if(mode!=='story')return;
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size===2){const [a,b]=fingers.values();span=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null;return}
 drag={x,y,sx:x,sy:y,move:false,id:e.pointerId};$('app').setPointerCapture(e.pointerId);$('app').style.cursor='grabbing'
});
$('app').addEventListener('pointermove',e=>{
 if(!fingers.has(e.pointerId)||mode!=='story')return;
 const x=e.clientX,y=e.clientY;
 fingers.set(e.pointerId,[x,y]);
 if(fingers.size===2){const [a,b]=fingers.values();let d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(span>0)zoomScene(d/span);span=d;return}
 if(!drag||e.pointerId!==drag.id)return;
 if(Math.hypot(x-drag.sx,y-drag.sy)>4)drag.move=true;
 if(drag.move){spinScene(x-drag.x,drag.y-y);drag.x=x;drag.y=y}
});
for(let action of ['pointerup','pointercancel'])window.addEventListener(action,e=>{
 fingers.delete(e.pointerId);
 if(mode!=='story'||!drag||drag.id!==e.pointerId)return;
 const {x,y,move}=drag;drag=null;$('app').style.cursor='grab';
 if(!move&&action==='pointerup'){
  let t=performance.now();
  if(view||readyIn!==null){playOrPause();return}
  if(t-lastClick<340)zoomScene(1.12);
  else if(y<H*.75)launch(x,y,shot++%3===2?1:0,.68);
  lastClick=t
 }
});
window.addEventListener('blur',()=>{fingers.clear();drag=null;span=0});
$('app').addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId){fingers.delete(e.pointerId);drag=null}});
$('app').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;if(mode==='story'&&$('modal').hidden){e.preventDefault();zoomScene(Math.exp(-e.deltaY*.0014))}},{passive:false});
window.addEventListener('keydown',e=>{
 if(fade)return;
 if(!e.isComposing&&(e.key==='L'||e.key==='l')&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&mode==='story'&&$('modal').hidden&&!e.repeat){e.preventDefault();togglePicture();return}
 if(prelude){if(question>=0)return;if(e.code==='Space'||e.key==='Enter'){e.preventDefault();if(!e.repeat)knock()}return}
 if(e.isComposing)return;
 if(e.key==='Escape'){if(!$('modal').hidden)closeMap();else if(mode==='story'){if(view?.playing||readyIn!==null)playOrPause();else openMap()}else if(mode==='wish')envelope(true);else if(mode==='letter'&&foldState===2)envelope();return}
 if(!$('modal').hidden&&e.key==='Tab'){
  const controls=[...$('modal').querySelectorAll('button,input,a[href]')].filter(n=>n.getClientRects().length&&!n.disabled);
  const index=controls.indexOf(document.activeElement),len=controls.length;
  e.preventDefault();controls[(index+(e.shiftKey?-1:1)+len)%len]?.focus();return
 }
 if(!$('modal').hidden||e.target.matches('input,textarea'))return;
 if(mode==='story'){
  if(view&&e.key.toLowerCase()==='r'){front();return}
  if(e.key.toLowerCase()==='v'){if(view||readyIn!==null)manual();else startRide();return}
  if((e.code==='Space'||e.key==='Enter')&&!e.target.closest('button')){e.preventDefault();playOrPause();return}
  if(e.key==='ArrowRight')keepWalking();
  if(e.key==='ArrowLeft')travel(station-1);
  if(e.key.toLowerCase()==='a'||e.key.toLowerCase()==='d')spinScene(e.key.toLowerCase()==='a'?-26:26,0)
 }
 if(e.target.closest('button,a'))return;
 if(e.code==='Space'||e.key==='Enter'){
  if(mode==='start')firstFire(.5*W,.39*H);
  e.preventDefault()
 }
});
// The two quadratic sections match the thread in the transition artwork.
function traceRoute(state){
 const u=clamp(.5*(state.at/state.delay+(state.swapped?1:0)),0,1),d=state.target;
 const pos=x=>{
  const a=x<=180?0:1;
  const p=x/180-a;
  const y=a?42+44*p-53*p*p:51-62*p+53*p*p;
  const dy=(a?44-106*p:-62+106*p)/180;
  return [x,y,Math.atan(dy)*180/PI]
 };
 const svg=$('haltStars');
 if(!state.drawn){
  state.drawn=true;let nodes='';
  for(let j=0;j<5;j++){
   let [x,y]=pos(44+j*68);
   const r=j===d?1.91:1;
   nodes+='<path class="'+(j<=d?'litPoint':'point')+'" transform="translate('+x+' '+y+') scale('+r+')" d="M0-6Q0 0 5 0Q0 0 0 6Q0 0 -5 0Q0 0 0-6"/>'
  }
  svg.innerHTML=nodes;
  $('railStop').textContent=['石家庄铁道大学','长安公园','西西弗书店 · 矢量咖啡','烟雨江南','我们的小家','小苗亲启'][d]||'';
  $('stationMemo').textContent=['从我们相遇的地方出发','等花开了，我们去走走','靠窗的位子，给你留着','这次，记得只带一把伞','听，有谁跑来迎接我们了','有几句话，我想亲手写给你'][d]||'';
  $('veil').classList.add('rail')
 }
 const x=clamp(44+(d-1+easing(quiet?.5:u))*68,-12,380);
 const [a,b,angle]=pos(x);
 $('paperBird').setAttribute('transform','translate('+a+' '+(b-14)+') rotate('+angle+')');
}
// The full trip can run hands free. Only a deliberate pause shows navigation.
const soundings=[
 ['小苗，靠窗的位置留给你。','雪落在你帽子上了。','走慢一点吧，我还不想松手。','新年的第一秒，想先抱抱你。'],
 ['小苗，长安公园的迎春花开了。','快看，最后那只小鸭追上来了。','长廊上头，有只燕子风筝。','再逛一圈？我还想牵着你。'],
 ['穿过书架，去找两个相邻的座位。','你写你的，我算我的。','最喜欢的，是偶尔抬头时，','恰好，你也在看我。'],
 ['小苗，江南在下雨。','听，雨点落在乌篷上。','穿过桥洞，去临河的茶楼坐坐。','伞再往你那边，挪一点。'],
 ['到家啦。','听见脚步声，它就跑来接你了。','今晚谁陪它下楼散步？','还是一起吧，我想牵着你的手。']
];
const durations=[17,18,19,20,17];
let view=null,journey=0,caption=-1,readyIn=null,autoIn=null,fade=null;
let savedProgress=0,sceneClock=0;
const easing=q=>q*q*(3-2*q);
function overview(){
 view=null;journey=0;caption=-1;readyIn=null;autoIn=null;fade=null;savedProgress=0;
 body.classList.remove('touring','moving','manual','paused','onward');
 $('veil').hidden=true;$('controls').hidden=true;$('actions').hidden=true;$('explore').hidden=true;
 $('hotspots').inert=true;$('arrival').style.opacity='';
}
function planDeparture(){
 // Don't count time when the tab is hidden, a ticket is open or midnight is sounding.
 $('opening').classList.add('arrived');autoBurst=performance.now()+1100;
 autoIn=4.15;body.classList.add('onward')
}
function dissolve(target,delay=1.14){
 if(fade)return;
 fade={target,at:0,delay,swapped:false};
 $('veil').hidden=false;$('veil').style.opacity=0;
}
function stepPlayback(dt){
 if(!$('modal').hidden||body.classList.contains('chiming'))return;
 if(fade){
  const f=fade;
  f.at+=dt;
  traceRoute(f);
  if(!f.swapped&&f.at>=f.delay){
   f.at=0;f.swapped=true;
   if(f.target>=stops.length)envelope();else travel(f.target);
   fade=f;$('veil').hidden=false;
  }
  let u=clamp(f.at/f.delay,0,1),value=easing(clamp((f.swapped?1-u:u)*1.65,0,1));
  $('veil').style.opacity=value;
  if(f.swapped&&u===1){$('veil').hidden=true;fade=null}
  return;
 }
 if(mode==='start'&&autoIn!==null){
  autoIn-=dt;
  if(autoIn<=0){autoIn=null;dissolve(0)}
  return
 }
 if(mode!=='story')return;
 sceneClock+=dt;
 if(view){advance(dt);return}
 if(readyIn===null||fingers.size)return;
 readyIn-=dt;
 if(readyIn<=.61){$('arrival').classList.remove('appear');$('arrival').style.opacity=0}
 if(readyIn<=0)startRide()
}
function manual(){
 if(mode!=='story')return;
 if(view)savedProgress=view.q;
 readyIn=null;view=null;caption=-1;journey=0;
 body.classList.remove('paused','moving','touring');body.classList.add('manual');
 $('arrival').style.opacity='';$('explore').hidden=false;$('controls').hidden=true;$('actions').hidden=true;
 $('hotspots').inert=false;$('next').textContent=station===4?'拆开信':'下一站';
 updateHint();reanimate($('arrival'));refreshPins(world.render(sceneClock,!quiet));
}
function startRide(){
 if(mode!=='story'||!$('modal').hidden)return;
 if(!body.classList.contains('chiming')){resetTimers();flares=[];sparks=[];shells=[];trailCleared=false}
 readyIn=null;
 view={playing:true,entering:true,amount:quiet?1:0,q:savedProgress,yaw:0,pitch:0,focal:1,steady:quiet,center:false,lookFor:0,endHold:0};
 journey=quiet?1:0;caption=-1;
 body.classList.remove('paused','manual');body.classList.add('touring','moving');
 $('hotspots').inert=true;$('controls').hidden=false;$('explore').hidden=true;$('actions').hidden=true;
 $('pausedTitle').textContent=stops[station].name;
 $('rideNext').textContent=station===4?'拆开信':'下一站';
 showPosition()
}
function playOrPause(){
 if(mode!=='story'||fade||!$('modal').hidden)return;
 if(!view){if(readyIn!==null)manual();else startRide();return}
 if(view.q>=1&&!view.playing){dissolve(station+1);return}
 view.playing=!view.playing;view.lookFor=0;$('pause').textContent='继续旅程';
 if(view.playing){view.center=true;$('app').focus({preventScroll:true})}
 body.classList.toggle('paused',!view.playing);
 $('actions').hidden=view.playing;if(!view.playing)showPosition();
}
function showPosition(){
 let q=view.q,n=q<.244?0:q<.485?1:q<.774?2:3;
 if(n!==caption){
  caption=n;$('caption').textContent=soundings[station][n];reanimate($('caption'))
 }
 if(view.playing)return;
 $('seek').value=round(1000*q);$('seek').style.setProperty('--filled',(q*100)+'%');
 $('seek').setAttribute('aria-valuetext',round(q*100)+'%')
}
function advance(dt){
 if(!view)return;
 const held=fingers.size||drag?.move;
 if(!held){
  if(view.playing&&view.lookFor>0){
   view.lookFor-=dt;if(view.lookFor<=0)view.center=true
  }
  if(view.center){
   const k=Math.exp(-3.85*dt);
   view.yaw=Math.atan2(sin(view.yaw),cos(view.yaw))*k;view.pitch*=k;view.focal=1+(view.focal-1)*k;
   if(abs(view.yaw)+abs(view.pitch)+abs(view.focal-1)<.003){
    view.yaw=view.pitch=0;view.focal=1;view.center=false
   }
  }
 }
 if(!view.playing||held)return;
 journey=quiet?1:min(1,journey+dt/1.84);
 view.amount=easing(journey);
 if(journey<1)return;
 const old=view.q;
 view.q=min(1,old+dt/durations[station]);
 if(!quiet&&station===0&&old<.904&&view.q>=.904){
  launch(W*.16,H*.214,2,.754);launch(W*.838,H*.32,1,.707)
 }
 if(!quiet&&station===4&&old<.899&&view.q>=.899)lantern(7);
 showPosition();
 if(view.q===1){
  view.endHold+=dt;if(view.endHold>.81)dissolve(station+1,station===4?1.31:1.16)
 }
}
function front(){if(view){view.center=true;view.lookFor=0}}
function freeLook(){
 view.center=false;view.lookFor=1.6;
}
function spinScene(x,y){
 if(!view){if(readyIn!==null)manual();return world.spin(x,y)}
 freeLook();
 const rate=clamp(4.8/W,.0038,.0104);
 view.yaw+=x*rate;
 view.pitch=clamp(view.pitch+y*rate*.66,-.926,.932)
}
function zoomScene(n){
 if(!view){if(readyIn!==null)manual();return world.magnify(n)}
 freeLook();view.focal=clamp(view.focal*n,.66,1.79)
}
function keepWalking(){if(mode==='story'&&!fade)dissolve(station+1,.46)}
$('resume').onclick=startRide;$('panorama').onclick=manual;
$('pause').onclick=playOrPause;$('rideNext').onclick=keepWalking;
$('seek').oninput=e=>{
 if(!view)return;
 view.playing=false;view.q=Number(e.target.value)/1000;view.endHold=0;
 journey=1;view.amount=1;front();showPosition();
 $('pause').textContent=view.q===1?(station===4?'拆开信':'前往下一站'):'继续旅程'
};
document.addEventListener('visibilitychange',()=>{
 previous=performance.now();
 if(document.hidden){fingers.clear();drag=null}
});


// One rising shell, five layers of light and the original 2026 sky.
const curtain=$('curtain'),first=curtain.getContext('2d');
const fuse=$('lightFuse');
let prelude=null;
// The same instant everywhere. A delayed browser timer can't unlock the screen
// on its own. No time override or preview flag is read from the URL.
const newYear=Date.parse('2027-01-01T00:00:00+08:00');
let earlyPass=false,knocks=0,question=-1,clockHandle,tipHandle,clockValue=-1;
const timerText='零点后，点击屏幕点燃烟花';
const prompts=['你确定要提前看吗？','真的确定吗？','真的真的确定吗？','我就知道'];
const answers=['我确定','真的确定','真的真的确定','点燃第一颗烟花'];
const timeParts=[$('hours'),$('minutes'),$('seconds')];
const winFocus=el=>el.focus({preventScroll:true});
function cancelQuestion(){
 $('tease').hidden=true;fuse.inert=false;knocks=0;question=-1;
 clearTimeout(tipHandle);$('watchTip').textContent=timerText
}
function showQuestion(n){
 clearTimeout(tipHandle);
 const dialog=$('tease'),note=dialog.firstElementChild;
 paperStock();question=n;
 fuse.inert=true;dialog.hidden=false;
 $('prompt').textContent=prompts[n];
 $('peek').textContent=answers[n];
 $('patient').hidden=n===3;$('fromRong').hidden=n!==2;
 note.dataset.step=n;
 note.classList.remove('fresh');void note.offsetWidth;note.classList.add('fresh');
 winFocus($('peek'))
}
function watchTime(){
 clearTimeout(clockHandle);
 if(prelude?.start!==null)return;
 const now=Date.now(),t=earlyPass?0:max(0,newYear-now),n=Math.ceil(t/1000);
 if(!n){
  const hadQuestion=question>=0;
  cancelQuestion();
  $('watch').hidden=true;fuse.querySelector('.invitation').hidden=false;
  fuse.setAttribute('aria-label','点击屏幕，点燃第一颗烟花');
  clockValue=0;
  if(hadQuestion)winFocus(fuse);
  return
 }
 if(clockValue!==n){
  const data=[floor(n/3600),floor(n/60)%60,n%60];
  $('watch').hidden=false;fuse.querySelector('.invitation').hidden=true;
  $('watch').classList.toggle('lastTen',n<=10);
  $('clockHeading').textContent=n<=10?'和我一起倒数':'小苗，陪我等零点吧';
  timeParts.forEach((el,i)=>{
   let v=String(data[i]).padStart(2,'0');
   if(el.textContent!==v){
    el.textContent=v;
    if(!quiet&&el.animate&&clockValue>0)el.animate([{opacity:.68,transform:'translateY(-.036em)'},{opacity:1,transform:'translateY(0)'}],{duration:370,easing:'ease-out'})
   }
  });
  const aria=data[0]+'时'+data[1]+'分'+data[2]+'秒';
  fuse.setAttribute('aria-label','距离北京时间 2027 年零点还有'+aria+'，'+timerText);
  clockValue=n
 }
 if(!document.hidden)clockHandle=setTimeout(watchTime,Math.min(1000,t%1000+6))
}
function knock(){
 if(!prelude||prelude.start!==null||question>=0)return;
 if(earlyPass||Date.now()>=newYear){watchTime();firePrelude();return}
 if(++knocks===3){showQuestion(0);return}
 const tip=$('watchTip');tip.textContent=knocks===1?'嘘，还没到零点呢。':'这么想提前看呀？';
 if(!quiet&&tip.animate)tip.animate([{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:300});
 clearTimeout(tipHandle);tipHandle=setTimeout(()=>{tip.textContent=timerText;knocks=0},4500)
}
$('peek').onclick=()=>{
 if(question<0)return;
 if(Date.now()>=newYear){watchTime();return}
 if(question<3){showQuestion(question+1);return}
 earlyPass=true;cancelQuestion();firePrelude()
};
$('patient').onclick=()=>{cancelQuestion();winFocus(fuse)};
$('tease').onkeydown=e=>{
 if(e.key==='Escape'){e.preventDefault();$('patient').click()}
 if(e.key==='Tab'){e.preventDefault();winFocus(document.activeElement===$('peek')&&!$('patient').hidden?$('patient'):$('peek'))}
 if(e.repeat&&(e.key==='Enter'||e.code==='Space'))e.preventDefault()
};
fuse.dispatchEvent(new Event('clockready'));
fuse.onclick=knock;
document.addEventListener('visibilitychange',watchTime);
window.addEventListener('pageshow',watchTime);
{
 const ran=seed(527);let ink='';
 for(let i=0;i<167;i++){
  let a=ran()*TAU,r=1+(ran()-.5)*.68,x=308*cos(a)*r,y=111*sin(a)*r-19*cos(a);
  if(abs(x)>352||abs(x)<253&&abs(y)<78)continue;
  ink+='<circle cx="'+x+'" cy="'+y+'" fill="'+colors[i%colors.length]+'" r="'+(.3+1.38*ran())+'" opacity="'+(.22+.75*ran())+'"/>'
 }
 $('motes').innerHTML=ink
}
function firePrelude(){
 if(!prelude||prelude.start!==null)return;
 if(!earlyPass&&Date.now()<newYear)return;
 clearTimeout(clockHandle);cancelQuestion();prelude.start=performance.now();
 fuse.hidden=true;delete fuse.dataset.queued;
 if(!muted)playMusic()
}
function startPrelude(){
 const rng=seed(20270101),traces=[],dots=[];
 const rings=[
  [111,1,.1,['#ffd673','#ffe5ac','#ffae47','#ffc26e'],1.05],
  [184,.91,.14,['#ff86af','#ff5167','#ffd388','#ff7584'],.87],
  [94,.69,.18,['#f173ee','#975cff','#448aff','#ffb47f'],1.05],
  [137,.53,.17,['#37ffed','#67ceff','#62aaff','#ffe890'],.88],
  [77,.34,.27,['#fff7e0','#ffce75','#ffead5'],.84]];
 for(let [n,r,spread,colors,power] of rings){
  for(let i=0;i<n;i++){
   let angle=TAU*(i+rng()*.8)/n,mag=r*(1+spread*(rng()-.55));
   traces.push({x:cos(angle)*mag,y:sin(angle)*mag,drag:1.48+rng()*.95,delay:(1-r)*.24+rng()*.063,life:1.42+rng()*1.15+(r>.95?.6:0),spin:rng()*TAU,c:colors[i%colors.length],power,w:.4+rng()*1.34,fall:.042+rng()*.059,tail:r>.95?.36:r>.6?.22:.14})
  }
 }
 for(let i=0;i<805;i++)dots.push({a:rng()*TAU,r:.14+rng()**.5*.94,tw:rng()*6,v:rng()*.15});
 prelude={start:null,traces,dots};body.classList.add('before');curtain.style.pointerEvents='auto';curtain.hidden=false;curtain.style.opacity=1;
 if(!music.paused)music.pause();
 pausing=false;fuse.hidden=false;
 $('app').inert=true;fit(first);first.fillStyle='#000';first.fillRect(0,0,W,H);
 cancelQuestion();clockValue=-1;watchTime();
 const taps=Number(fuse.dataset.queued||0),asked=fuse.dataset.fire==='yes';
 delete fuse.dataset.queued;delete fuse.dataset.fire;
 if(asked)knock();else for(let i=0;i<taps&&Date.now()<newYear;i++)knock();
}
function finishPrelude(){
 clearTimeout(clockHandle);cancelQuestion();prelude=null;fuse.hidden=true;curtain.hidden=true;body.classList.remove('before');$('app').inert=false;
 curtain.width=curtain.height=1
}

function lightFirst(ts){
 if(!prelude||prelude.start===null)return;
 const {traces,dots}=prelude;
 const time=max(0,ts-prelude.start)*.001*(quiet?3:1),ignition=0,lift=1.18,t=time-lift;
 const c=first,x=W*.5,y=H*.405,r=min(W*.486,H*.42,535);
 if(c.canvas.width!==round(W*min(dpr,4096/max(W,H)))||c.canvas.height!==round(H*min(dpr,4096/max(W,H))))fit(c);
 freshSurface(c);c.fillStyle='#000';c.fillRect(0,0,W,H);
 if(time<ignition)return;
 if(t>3.03){finishPrelude();return}
 if(t>1.13){
   const k=clamp((t-1.13)/1.85,0,1);curtain.style.opacity=1-k*k*(3-2*k);
   body.classList.remove('before');
   if(t>1.95){$('app').inert=false;curtain.style.pointerEvents='none'}
 }
 const stem=u=>[x+sin(u*9)*min(6,W*.01)*sin(PI*u),y+(H*1.012-y)*(1-u)**1.52];
 const u=min(1,(time-ignition)/lift);
 c.globalCompositeOperation='lighter';
 if(t<.65&&!quiet){
  for(let i=0;i<189;i++){
   let p=dots[i],v=p.r*p.r*.37,age=v+max(t,0);if(v>u||age>.64)continue;
   const [a,b]=stem(u-v),cx=a+cos(p.a)*age*36,cy=b+age*age*185;
   c.globalAlpha=max(0,1-age/.64)**2*(.53+.47*sin(p.tw+t*14));c.fillStyle='#ffc05b';
   c.fillRect(cx,cy,1.15+p.v*11,1.8+p.v*21)
  }
  if(t<0){
   const [a,b]=stem(u);c.globalAlpha=1;
   let g=c.createLinearGradient(0,b,0,b+H*.21);g.addColorStop(0,'#fff9c9');g.addColorStop(.2,'#ffd56f');g.addColorStop(1,'#fe802300');
   c.beginPath();c.strokeStyle=g;c.lineWidth=2.15;
   for(let i=0;i<=42;i++)c.lineTo(...stem(max(0,u-i*.0042)));c.stroke();
   radial(c,a,b,17,43,'#ff8c23',.74);radial(c,a,b,85,85,'#e66413',.11);
   star(c,a,b,8,'#fff9d7');return
  }
 }else if(t<0)return;
 c.globalAlpha=1;
 const dt=quiet?.69:t;
 radial(c,x,y,r*1.42,r*1.33,'#7e3168',.38*Math.exp(-dt*1.05));
 radial(c,x,y,r*.86,r*.82,'#ff945c',.43*Math.exp(-dt*2.3));
 if(dt<.48){
   let a=1-dt/.48;radial(c,x,y,r*.7,r*.7,'#ffd78d',a*.97);
   radial(c,x,y,r*(.21+dt*.55),r*(.21+dt*.55),'#fffcd9',a);star(c,x,y,a*r*.12,'#fffacf')
 }
 // Glowing suspended stars behind the tips of the moving trails.
 for(let i=0;i<traces.length;i+=2){
  const p=traces[i],age=dt-p.delay;
  if(age<=0||age>=p.life)continue;
  let f=1-Math.exp(-age*p.drag),a=(1-age/p.life)*p.power;
  let u=x+p.x*r*f,v=y+p.y*r*f+p.fall*r*age*age;
  let size=(1.66+p.w*2.4)*min(1.9,W/360);
  radial(c,u,v,size,size,p.c,.49*a)
 }
 c.globalAlpha=1;
 radial(c,x,y,r*.3,r*.3,'#ffa459',.56*Math.exp(-1.21*dt));
 c.lineCap='round';
 for(let p of traces){
   let b=dt-p.delay;if(b<0||b>p.life)continue;
   const fade=(1-b/p.life),lx=p.x*r,ly=p.y*r,down=p.fall*r;
   const f=1-Math.exp(-b*p.drag),px=x+f*lx,py=y+f*ly+down*b*b;
   c.strokeStyle=c.fillStyle=p.c;
   let flick=.82+sin(b*23+p.spin)*.18;
   let length=min(b,p.tail*(.74+b*.52));
   for(let j=0;j<3;j++){
    let h=b-length*j/3,d=max(0,b-length*(j+1)/3);
    let a=1-Math.exp(-h*p.drag),z=1-Math.exp(-d*p.drag);
    c.globalAlpha=min(.91,fade*1.27)*p.power*flick*[.84,.4,.145][j];
    c.lineWidth=max(.36,p.w*(1-.23*j)*min(1.36,W/600+.54));
    c.beginPath();c.moveTo(x+lx*a,y+ly*a+down*h*h);
    c.quadraticCurveTo(x+lx*(a+z)/2,y+ly*(a+z)/2+down*d*h,x+lx*z,y+ly*z+down*d*d);c.stroke()
   }
   const size=(1+p.w)*(.61+.59*fade)*min(W/500,1.3);
   c.globalAlpha=min(1,fade*1.61)*flick;c.fillRect(px-size/2,py-size/2,size,size);
   if(p.w>1.36){
    c.globalAlpha*=.18;c.fillRect(px-size,py-size,size*2,size*2);
    if(sin(p.spin+14*b)>.71){c.globalAlpha=fade;star(c,px,py,size*1.33,'#fff6d7',false)}
   }
 }
 for(let p of dots){
  let d=dt-p.v*1.28;if(d<0)continue;
  let l=r*p.r*(1-Math.exp(-1.94*d)),a=p.a+sin(p.tw)*.027*d,b=p.v*9+.65;
  c.globalAlpha=clamp((2.62-d)*.49,0,1)*(.48+.48*cos(p.tw+21*d));
  c.fillStyle=p.r>.75?'#ffca77':'#fff3cb';c.fillRect(x+l*cos(a),y+l*sin(a)+d*d*r*(p.v+.048),b,b)
 }
 c.globalAlpha=1;c.globalCompositeOperation='source-over'
}

startPrelude();
// Frame pacing uses a rolling window of actual presentation intervals.
// Avoid oscillating at the threshold and preserve full-resolution text.
let previous=0,paintAt=0,renderAt=0,samples=0,slow=0,fast=0,cooldown=0,deltaSum=0;
let lean=!!navigator.deviceMemory&&navigator.deviceMemory<=3;
let shiftX=0,shiftY=0;
let optimal=lean?.82:1,badFrames=0;
function survey(dt,ts){
 if(!world||fade||fingers.size||ts<cooldown||!$('modal').hidden)return;
 if(world.gpu){
  badFrames=dt>.108?badFrames+1:0;
  if(badFrames>=4){world.useCPU();lean=true;badFrames=samples=deltaSum=slow=0;cooldown=ts+1200;return}
 }
 if(!view?.playing&&readyIn===null)return;
 dt=min(dt,.24);
 deltaSum+=dt;samples++;
 if(dt>.0238)slow++;
 if(deltaSum<1.21||samples<8)return;
 const avg=deltaSum/samples;
 const gpu=world.gpu;
 const struggling=gpu?(avg>.026||slow>samples*.294):avg>.043;
 fast=avg<(gpu?.0196:.03)?fast+1:0;
 if(struggling||fast>=4){
  const q=world.quality,goal=clamp(q+(struggling?(avg>.037?-.185:-.109):.084),gpu?.58:.54,1);
  if(abs(q-goal)>.03){
   world.tune(goal);cooldown=ts+1650;fast=0
  }
  lean=!world.gpu||world.quality<.84;
 }
 deltaSum=samples=slow=0
}
function frame(ts){
 requestAnimationFrame(frame);
 if(document.hidden||ts-previous<12)return;
 if(monitorDpr!==(window.devicePixelRatio||1))syncDisplay();
 if(W<2||H<2)return;
 const actual=(ts-previous)*.001,dt=min(.1,actual);
 if(prelude?.start===null){previous=ts;return}
 if(prelude){lightFirst(ts);if(prelude&&body.classList.contains('before')){previous=ts;return}}
 previous=ts;
 if(!$('modal').hidden)return;
 if(mode==='story')survey(actual,ts);
 stepPlayback(min(.19,actual));
 if(autoBurst&&ts>autoBurst&&!quiet){
   let x=(shot%2===0?.07+random()*.21:.72+random()*.21);
   launch(x*W,(.12+random()*.45)*H,shot%4===2?1:shot%3===0?2:0,.86);shot++;autoBurst=ts+1370+random()*1640
 }
 if(ts-paintAt>(mode==='start'&&!beat?48:mode==='letter'?46:lean&&mode==='story'?(station===3?171:94):30)){
  if(mode==='story'){
   const heading=view?.yaw||0,pitch=view?.pitch||0;
   const shift=quiet||world?.simple?0:-.023*sin(heading)+(lean?0:.012*sin(sceneClock*.47))+.017*drift;
   const y=quiet||world?.simple?0:-.014*pitch+(lean?0:.005*cos(sceneClock*.34));
   shiftX=round(shift*W);shiftY=round(y*H);
   clouds.canvas.style.transform='translate3d('+shiftX+'px,'+shiftY+'px,0) scale(1.12)';
   sky.canvas.style.transform='translate3d('+round(-.37*shift*W)+'px,'+round(y*H*.27)+'px,0) scale(1.05)'
  }
  atmosphere(ts/1000,min(.11,(ts-paintAt)/1000));
  paintAt=ts
 }
 if(mode==='story'&&(ts-renderAt>(view||drag||fingers.size?11.5:28.9))){
  renderAt=ts;const pins=world.render(sceneClock,!quiet,view);
  if(station===3&&!quiet&&!world.simple)weather(ts*.001);
  if(!view&&readyIn===null)refreshPins(pins)
 }
 fireworks(dt);
 if(blossoms.length)drawPetals(dt);
 if(mode==='wish')wishFrame(ts,dt)
}
requestAnimationFrame(frame);
